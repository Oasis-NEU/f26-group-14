// SET-05 required test (docs/workflow/testing.md): "Deleting the account requires the
// confirm modal. Canceling does nothing."
//
// We replace two things with fakes:
//   - src/lib/deleteAccount.js, so no test ever deletes a real account (testing.md rule 3)
//   - src/lib/supabase.js, because Settings still loads the profile straight from Supabase
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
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
  render(
    <MemoryRouter initialEntries={['/settings']}>
      <Routes>
        <Route path="/settings" element={<Settings session={session} />} />
        <Route path="/" element={<h1>Home page</h1>} />
      </Routes>
    </MemoryRouter>,
  )
  // Wait for the profile to finish loading.
  await screen.findByRole('heading', { name: 'Settings' })
}

async function openDeleteDialog() {
  await userEvent.click(screen.getByRole('button', { name: 'Delete account' }))
  return screen.getByRole('dialog', { name: 'Delete your account?' })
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

  it('Cancel closes the modal and does nothing', async () => {
    await renderSettings()
    await openDeleteDialog()

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(deleteAccount).not.toHaveBeenCalled()
    expect(mock.supabase.auth.signOut).not.toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument()
  })

  it('Confirm calls deleteAccount once, then goes to the home page', async () => {
    deleteAccount.mockResolvedValue({ error: null })
    await renderSettings()
    await openDeleteDialog()

    await userEvent.click(screen.getByRole('button', { name: 'Delete my account' }))

    expect(await screen.findByRole('heading', { name: 'Home page' })).toBeInTheDocument()
    expect(deleteAccount).toHaveBeenCalledTimes(1)
  })

  it('shows the error and stays on Settings when the delete fails', async () => {
    deleteAccount.mockResolvedValue({ error: { message: 'Could not delete your account.' } })
    await renderSettings()
    await openDeleteDialog()

    await userEvent.click(screen.getByRole('button', { name: 'Delete my account' }))

    expect(await screen.findByText('Could not delete your account.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Home page' })).not.toBeInTheDocument()
  })
})
