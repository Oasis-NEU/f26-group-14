// AUTH-02 (TEST-01 backfill): the sign-in form.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import SignIn from './signin'

const mock = vi.hoisted(() => ({ supabase: null }))
vi.mock('../lib/supabase', async () => {
  const { createSupabaseMock } = await import('../test/supabaseMock')
  mock.supabase = createSupabaseMock()
  return { supabase: mock.supabase }
})

beforeEach(() => {
  vi.clearAllMocks()
})

async function signIn(email = 'Paws@Northeastern.edu', password = 'goodpassword') {
  const user = userEvent.setup()
  render(
    <MemoryRouter>
      <SignIn />
    </MemoryRouter>,
  )
  await user.type(screen.getByLabelText(/^northeastern email/i), email)
  await user.type(screen.getByLabelText(/^password/i), password)
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  return user
}

describe('Sign in', () => {
  it('calls signInWithPassword with the lower-cased email and the password', async () => {
    await signIn()
    expect(mock.supabase.auth.signInWithPassword).toHaveBeenCalledTimes(1)
    expect(mock.supabase.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'paws@northeastern.edu', password: 'goodpassword',
    })
  })

  it('shows "Wrong email or password." for invalid_credentials', async () => {
    mock.supabase.auth.signInWithPassword.mockResolvedValueOnce({
      data: {}, error: { code: 'invalid_credentials', message: 'Invalid login credentials' },
    })
    await signIn()
    expect(await screen.findByText('Wrong email or password.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Email me a verification code' })).not.toBeInTheDocument()
  })

  it('shows the resend button for email_not_confirmed, and it sends a signup code', async () => {
    mock.supabase.auth.signInWithPassword.mockResolvedValueOnce({
      data: {}, error: { code: 'email_not_confirmed', message: 'Email not confirmed' },
    })
    const user = await signIn()
    expect(await screen.findByText("Your account isn't verified yet.")).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Email me a verification code' }))

    expect(mock.supabase.auth.resend).toHaveBeenCalledWith({ type: 'signup', email: 'paws@northeastern.edu' })
    expect(await screen.findByRole('heading', { name: 'Verify your email' })).toBeInTheDocument()
  })
})
