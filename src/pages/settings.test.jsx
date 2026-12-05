// TEST-01 backfill for SET-01 (Settings profile) and AUTH-07 (change password), plus
// SET-02/03/04 (move-out date, payment handles, notification preferences).
// The required tests are listed in the SET-01 and SET-02..04 rows of docs/workflow/testing.md.
//
// Settings talks to Supabase directly (there's no src/lib/ helper for profiles yet),
// so this file uses the shared fake Supabase from src/test/supabaseMock.js.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithSession } from '../test/renderWithSession'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import Settings from './settings'
import { pickOption } from '../test/pickOption'
import { onProfileUpdate } from '../lib/profileEvents'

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

// DS-03: the nav's account menu (ProfileMenu) runs its own profiles query. These tests check
// Settings' queries only, so swap the menu for an empty stand-in that queries nothing.
vi.mock('../components/ui/ProfileMenu', () => ({ default: () => null }))

const USER_ID = 'user-123'
const EMAIL = 'husky@northeastern.edu'
const session = { user: { id: USER_ID, email: EMAIL } }

const savedProfile = {
  first_name: 'Paws',
  last_name: 'Husky',
  bio: 'Second-year CS',
  avatar_url: null,
  campus: 'Boston',
  // SET-02/03/04 columns (DATA-12)
  move_out_date: null,
  venmo_handle: 'paws_husky',
  zelle_contact: null,
  payment_link_url: null,
  notify_new_messages: true,
  notify_reminders: true,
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
  renderWithSession(
    <MemoryRouter>
      <Settings />
    </MemoryRouter>,
    { session: session },
  )
  await screen.findByRole('heading', { name: 'Settings' })
}

describe('Settings: profile (SET-01)', () => {
  it('tells the rest of the page (the nav avatar) about the saved name and picture', async () => {
    const user = userEvent.setup()
    const heard = vi.fn()
    const stop = onProfileUpdate(heard)
    await renderSettings()

    const firstName = screen.getByLabelText('First name')
    await user.clear(firstName)
    await user.type(firstName, 'Paws')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('Saved!')).toBeInTheDocument()
    expect(heard).toHaveBeenCalledTimes(1)
    expect(heard.mock.calls[0][0]).toMatchObject({ first_name: 'Paws', avatar_url: null })
    stop()
  })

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
    await pickOption(user, /^Campus/, 'Not set')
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
      // The SET-02/03/04 fields are saved by the same button; here they're just what was loaded.
      move_out_date: null,
      venmo_handle: 'paws_husky',
      zelle_contact: null,
      payment_link_url: null,
      notify_new_messages: true,
      notify_reminders: true,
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

describe('Settings: move-out date, payment handles, notifications (SET-02/03/04)', () => {
  // "Today" is pinned to Dec 2, 2026, so the move-out checks don't change with the real date.
  // Only Date is faked, so user-event and findBy... keep their real timers.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 2, 12, 0))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('loads the new columns by name, never with select("*")', async () => {
    await renderSettings()

    expect(mock.supabase.query.select).toHaveBeenCalledTimes(1)
    const columns = mock.supabase.query.select.mock.calls[0][0]
    expect(columns).not.toContain('*')
    for (const column of ['move_out_date', 'venmo_handle', 'zelle_contact', 'payment_link_url',
      'notify_new_messages', 'notify_reminders']) {
      expect(columns).toContain(column)
    }
    // And the saved values show up in the form.
    expect(screen.getByLabelText(/^Venmo/)).toHaveValue('paws_husky')
    expect(screen.getByRole('checkbox', { name: /new messages/i })).toBeChecked()
  })

  it('saves the exact payload, trimming the fields and dropping the Venmo @', async () => {
    const user = userEvent.setup()
    await renderSettings()
    // Forget the calls made while loading, so the checks below can only match the SAVE.
    mock.supabase.from.mockClear()
    mock.supabase.query.eq.mockClear()

    await user.type(screen.getByLabelText(/^Move-out date/), '2027-05-01')
    const venmo = screen.getByLabelText(/^Venmo/)
    await user.clear(venmo)
    await user.type(venmo, ' @Paws_Husky-2 ')
    await user.type(screen.getByLabelText(/^Zelle/), ' paws@northeastern.edu ')
    await user.type(screen.getByLabelText(/^Payment link/), 'https://buy.stripe.com/test_abc')
    await user.click(screen.getByRole('checkbox', { name: /new messages/i }))

    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Saved!')
    expect(mock.supabase.from).toHaveBeenCalledWith('profiles')
    expect(mock.supabase.query.update).toHaveBeenCalledTimes(1)
    expect(mock.supabase.query.update).toHaveBeenCalledWith({
      first_name: 'Paws',
      last_name: 'Husky',
      campus: 'Boston',
      bio: 'Second-year CS',
      avatar_url: null,
      move_out_date: '2027-05-01',
      venmo_handle: 'Paws_Husky-2',
      zelle_contact: 'paws@northeastern.edu',
      payment_link_url: 'https://buy.stripe.com/test_abc',
      notify_new_messages: false,
      notify_reminders: true,
    })
    expect(mock.supabase.query.eq).toHaveBeenCalledWith('id', USER_ID)
    expect(mock.supabase.query.eq).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['a payment link that is not https://', /^Payment link/, 'http://pay.example/me',
      'Payment link must be a full https:// address, like https://buy.stripe.com/...'],
    ['a Venmo handle with a space', /^Venmo/, 'paws husky',
      'Venmo handle can only use letters, numbers, - and _ (up to 30 characters).'],
    ['a move-out date in the past', /^Move-out date/, '2026-12-01',
      "Move-out date can't be in the past. Pick a new date or clear it."],
  ])('rejects %s without saving', async (_name, label, value, errorText) => {
    const user = userEvent.setup()
    await renderSettings()

    const box = screen.getByLabelText(label)
    await user.clear(box)
    await user.type(box, value)
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(errorText)
    expect(mock.supabase.query.update).not.toHaveBeenCalled()
  })

  it('shows the error when saving fails, and no success message', async () => {
    const user = userEvent.setup()
    await renderSettings()
    // Loading is done, so the NEXT result the fake database gives back is the save's.
    mock.supabase.setResult({ data: null, error: { message: 'new row violates check constraint' } })

    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('new row violates check constraint')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('says the payment handles are visible to signed-in students, and never asks for cards or keys', async () => {
    await renderSettings()

    const payment = screen.getByRole('region', { name: 'Payment handles' })
    expect(payment).toHaveTextContent(/visible to signed-in students/i)
    // Only the three handle boxes: nothing that looks like a card number, bank account, or key.
    expect(screen.queryByLabelText(/card|cvv|api key|secret|account number|routing/i)).not.toBeInTheDocument()
  })
})
