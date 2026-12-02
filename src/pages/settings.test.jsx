// TEST-01 backfill for SET-01 (Settings profile) and AUTH-07 (change password).
// The required tests are listed in the SET-01 row of docs/workflow/testing.md.
//
// Settings talks to Supabase directly (there's no src/lib/ helper for profiles yet),
// so this file uses the shared fake Supabase from src/test/supabaseMock.js.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import Settings from './settings'

const mock = vi.hoisted(() => ({ supabase: null }))
vi.mock('../lib/supabase', async () => {
  const { createSupabaseMock } = await import('../test/supabaseMock')
  mock.supabase = createSupabaseMock()
  return { supabase: mock.supabase }
})

// shrinkImage draws on a <canvas>, which the fake browser (jsdom) doesn't have.
// Here it just hands back the same file, so we can check what gets uploaded.
vi.mock('../lib/shrinkImage', () => ({
  shrinkImage: vi.fn(async (file) => file),
}))

const USER_ID = 'user-123'
const EMAIL = 'husky@northeastern.edu'
const session = { user: { id: USER_ID, email: EMAIL } }

const savedProfile = {
  first_name: 'Paws',
  last_name: 'Husky',
  bio: 'Second-year CS',
  avatar_url: null,
  campus: 'Boston',
}

// One shared storage bucket object, so the test can see what upload() was called with.
// (The shared mock makes a new object on every storage.from() call.)
let bucket

beforeEach(() => {
  vi.clearAllMocks()
  mock.supabase.setResult({ data: savedProfile, error: null })

  bucket = {
    upload: vi.fn(() => Promise.resolve({ data: {}, error: null })),
    getPublicUrl: vi.fn((path) => ({ data: { publicUrl: `https://example.test/${path}` } })),
  }
  mock.supabase.storage.from.mockImplementation(() => bucket)

  // jsdom has no URL.createObjectURL (used for the picture preview).
  URL.createObjectURL = vi.fn(() => 'blob:preview')
  URL.revokeObjectURL = vi.fn()
})

// Draws the Settings page and waits until the saved profile has loaded.
async function renderSettings() {
  render(
    <MemoryRouter>
      <Settings session={session} />
    </MemoryRouter>,
  )
  await screen.findByRole('heading', { name: 'Settings' })
}

describe('Settings: profile (SET-01)', () => {
  it('saves the exact payload, turning a blank last name and a blank campus into null', async () => {
    const user = userEvent.setup()
    await renderSettings()
    // Loading the page already called from('profiles') and eq('id', ...). Forget those calls,
    // so the checks below can only be satisfied by the SAVE.
    mock.supabase.from.mockClear()
    mock.supabase.query.eq.mockClear()

    const firstName = screen.getByLabelText('First name')
    await user.clear(firstName)
    await user.type(firstName, '  Paws  ')
    await user.clear(screen.getByLabelText('Last name (optional)'))
    await user.selectOptions(screen.getByLabelText(/^Campus/), 'Not set')
    const bio = screen.getByLabelText(/^Bio/)
    await user.clear(bio)
    await user.type(bio, ' Selling a lamp ')

    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('Saved!')).toBeInTheDocument()
    expect(mock.supabase.from).toHaveBeenCalledWith('profiles')
    expect(mock.supabase.query.update).toHaveBeenCalledTimes(1)
    expect(mock.supabase.query.update).toHaveBeenCalledWith({
      first_name: 'Paws',
      last_name: null,
      campus: null,
      bio: 'Selling a lamp',
      avatar_url: null,
    })
    expect(mock.supabase.query.eq).toHaveBeenCalledWith('id', USER_ID)
    expect(mock.supabase.query.eq).toHaveBeenCalledTimes(1)
  })

  it('uploads a new picture to avatars/<uid>/avatar with upsert', async () => {
    const user = userEvent.setup()
    await renderSettings()

    const photo = new File(['pixels'], 'me.png', { type: 'image/png' })
    await user.upload(screen.getByLabelText('Change picture'), photo)
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('Saved!')).toBeInTheDocument()
    expect(mock.supabase.storage.from).toHaveBeenCalledWith('avatars')
    expect(bucket.upload).toHaveBeenCalledTimes(1)
    expect(bucket.upload).toHaveBeenCalledWith(
      `${USER_ID}/avatar`,
      photo,
      expect.objectContaining({ upsert: true }),
    )
    // The profile then points at the new picture's public URL.
    expect(mock.supabase.query.update).toHaveBeenCalledWith(
      expect.objectContaining({
        avatar_url: expect.stringContaining(`https://example.test/${USER_ID}/avatar`),
      }),
    )
  })

  it('rejects an empty first name without saving', async () => {
    const user = userEvent.setup()
    await renderSettings()

    await user.clear(screen.getByLabelText('First name'))
    await user.type(screen.getByLabelText('First name'), '   ')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('Please enter your first name.')).toBeInTheDocument()
    expect(mock.supabase.query.update).not.toHaveBeenCalled()
    expect(bucket.upload).not.toHaveBeenCalled()
  })
})

describe('Settings: change password (AUTH-07)', () => {
  // Fills in the three password boxes (an empty string leaves a box blank) and submits.
  async function changePassword(user, { current, next, confirm }) {
    if (current) await user.type(screen.getByLabelText('Current password'), current)
    if (next) await user.type(screen.getByLabelText(/^New password/), next)
    if (confirm) await user.type(screen.getByLabelText('Confirm new password'), confirm)
    await user.click(screen.getByRole('button', { name: 'Update password' }))
  }

  function expectNoAuthCalls() {
    expect(mock.supabase.auth.signInWithPassword).not.toHaveBeenCalled()
    expect(mock.supabase.auth.updateUser).not.toHaveBeenCalled()
  }

  it('rejects an empty current password before any call', async () => {
    const user = userEvent.setup()
    await renderSettings()

    await changePassword(user, { current: '', next: 'newpass123', confirm: 'newpass123' })

    expect(await screen.findByText('Please enter your current password.')).toBeInTheDocument()
    expectNoAuthCalls()
  })

  it('rejects a new password under 8 characters before any call', async () => {
    const user = userEvent.setup()
    await renderSettings()

    await changePassword(user, { current: 'oldpass123', next: 'short7!', confirm: 'short7!' })

    expect(await screen.findByText('New password must be at least 8 characters.')).toBeInTheDocument()
    expectNoAuthCalls()
  })

  it('rejects a new password without a number before any call', async () => {
    const user = userEvent.setup()
    await renderSettings()

    await changePassword(user, { current: 'oldpass123', next: 'abcdefgh', confirm: 'abcdefgh' })

    expect(await screen.findByText('New password must include at least one letter and one number.')).toBeInTheDocument()
    expectNoAuthCalls()
  })

  it('rejects mismatched new passwords before any call', async () => {
    const user = userEvent.setup()
    await renderSettings()

    await changePassword(user, { current: 'oldpass123', next: 'newpass123', confirm: 'newpass124' })

    expect(await screen.findByText("New passwords don't match.")).toBeInTheDocument()
    expectNoAuthCalls()
  })

  it('rejects a new password equal to the current one before any call', async () => {
    const user = userEvent.setup()
    await renderSettings()

    await changePassword(user, { current: 'samepass123', next: 'samepass123', confirm: 'samepass123' })

    expect(await screen.findByText('New password must be different from your current one.')).toBeInTheDocument()
    expectNoAuthCalls()
  })

  it('shows "Current password is incorrect" for a wrong current password and never calls updateUser', async () => {
    mock.supabase.auth.signInWithPassword.mockResolvedValueOnce({
      data: {},
      error: { code: 'invalid_credentials', message: 'Invalid login credentials' },
    })
    const user = userEvent.setup()
    await renderSettings()

    await changePassword(user, { current: 'wrongpass1', next: 'newpass123', confirm: 'newpass123' })

    expect(await screen.findByText('Current password is incorrect.')).toBeInTheDocument()
    expect(mock.supabase.auth.signInWithPassword).toHaveBeenCalledWith({ email: EMAIL, password: 'wrongpass1' })
    expect(mock.supabase.auth.updateUser).not.toHaveBeenCalled()
  })

  it('updates the password when the current one is right', async () => {
    const user = userEvent.setup()
    await renderSettings()

    await changePassword(user, { current: 'oldpass123', next: 'newpass123', confirm: 'newpass123' })

    expect(await screen.findByText('Password updated!')).toBeInTheDocument()
    expect(mock.supabase.auth.updateUser).toHaveBeenCalledWith({ password: 'newpass123' })
  })
})
