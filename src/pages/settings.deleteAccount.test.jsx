// SET-05 required test (docs/workflow/testing.md): "Deleting the account requires the
// confirm modal. Canceling does nothing."
// Plus re-authentication: the modal asks for the current password, and the server checks it.
//
// We replace two things with fakes:
//   - src/lib/deleteAccount.js, so no test ever deletes a real account (testing.md rule 3)
//   - src/lib/supabase.js, because Settings still loads the profile straight from Supabase
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderWithSession } from '../test/renderWithSession'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import Settings from './settings'
import { deleteAccount } from '../lib/deleteAccount'

vi.mock('../lib/deleteAccount', () => ({ deleteAccount: vi.fn() }))

const mock = vi.hoisted(() => ({ supabase: null }))
vi.mock('../lib/supabase', async () => {
  const { createSupabaseMock } = await import('../test/supabaseMock')
  mock.supabase = createSupabaseMock()
  return { supabase: mock.supabase }
})

const session = { user: { id: 'user-123', email: 'husky@northeastern.edu' } }

beforeEach(() => {
  vi.clearAllMocks()
  // What the profile query returns when Settings loads.
  mock.supabase.setResult({
    data: { first_name: 'Paws', last_name: null, bio: '', avatar_url: null, campus: null },
    error: null,
  })
})

// Shows Settings at /settings, plus a stand-in Home page at / so we can tell when we've left.
async function renderSettings() {
  renderWithSession(
    <MemoryRouter initialEntries={['/settings']}>
      <Routes>
        <Route path="/settings" element={<Settings />} />
        <Route path="/" element={<h1>Home page</h1>} />
      </Routes>
    </MemoryRouter>,
    { session: session },
  )
  // Wait for the profile to finish loading.
  await screen.findByRole('heading', { name: 'Settings' })
}

async function openDeleteDialog() {
  await userEvent.click(screen.getByRole('button', { name: 'Delete account' }))
  return screen.getByRole('dialog', { name: 'Delete your account?' })
}

// The password box inside the dialog. (Settings has another "Current password" box in the
// Change password form, so we only look inside the dialog.)
function passwordField(dialog) {
  return within(dialog).getByLabelText('Current password')
}

describe('Settings: delete account', () => {
  it('clicking "Delete account" only opens the confirm modal and deletes nothing yet', async () => {
    await renderSettings()

    const dialog = await openDeleteDialog()

    expect(dialog).toHaveTextContent(/profile/i)
    expect(dialog).toHaveTextContent(/listings/i)
    expect(dialog).toHaveTextContent(/photos/i)
    expect(dialog).toHaveTextContent(/can't be undone/i)
    expect(deleteAccount).not.toHaveBeenCalled()
  })

  it('the "Delete account" button uses the shared outline button with no one-off inline colours', async () => {
    await renderSettings()

    const button = screen.getByRole('button', { name: 'Delete account' })
    expect(button).toHaveClass('btn', 'btn--outline')
    expect(button).not.toHaveAttribute('style')
  })

  it('Cancel closes the modal and does nothing', async () => {
    await renderSettings()
    await openDeleteDialog()

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(deleteAccount).not.toHaveBeenCalled()
    expect(mock.supabase.auth.signOut).not.toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument()
  })

  it('asks for the current password, and Confirm stays disabled until one is typed', async () => {
    await renderSettings()
    const dialog = await openDeleteDialog()

    const field = passwordField(dialog)
    expect(field).toHaveAttribute('type', 'password')
    expect(field).toHaveAttribute('autocomplete', 'current-password')
    expect(field).toBeRequired()

    const confirm = within(dialog).getByRole('button', { name: 'Delete my account' })
    expect(confirm).toBeDisabled()
    await userEvent.click(confirm)
    expect(deleteAccount).not.toHaveBeenCalled()

    await userEvent.type(field, 'hunter2hunter2')
    expect(confirm).toBeEnabled()
  })

  it('Confirm passes the typed password to deleteAccount once, then goes to the home page', async () => {
    deleteAccount.mockResolvedValue({ error: null })
    await renderSettings()
    const dialog = await openDeleteDialog()

    await userEvent.type(passwordField(dialog), 'hunter2hunter2')
    await userEvent.click(screen.getByRole('button', { name: 'Delete my account' }))

    expect(await screen.findByRole('heading', { name: 'Home page' })).toBeInTheDocument()
    expect(deleteAccount).toHaveBeenCalledTimes(1)
    expect(deleteAccount).toHaveBeenCalledWith('hunter2hunter2')
  })

  it('shows "Password is incorrect." inside the dialog when the server answers 403', async () => {
    deleteAccount.mockResolvedValue({ error: { message: 'Password is incorrect.' } })
    await renderSettings()
    const dialog = await openDeleteDialog()

    await userEvent.type(passwordField(dialog), 'wrong password')
    await userEvent.click(screen.getByRole('button', { name: 'Delete my account' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Password is incorrect.')
    // Still on Settings with the dialog open, so the user can try again.
    expect(screen.getByRole('dialog', { name: 'Delete your account?' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Home page' })).not.toBeInTheDocument()
  })

  it('shows the error and stays on Settings when the delete fails', async () => {
    deleteAccount.mockResolvedValue({ error: { message: 'Could not delete your account.' } })
    await renderSettings()
    const dialog = await openDeleteDialog()

    await userEvent.type(passwordField(dialog), 'hunter2hunter2')
    await userEvent.click(screen.getByRole('button', { name: 'Delete my account' }))

    expect(await screen.findByText('Could not delete your account.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Home page' })).not.toBeInTheDocument()
  })
})
