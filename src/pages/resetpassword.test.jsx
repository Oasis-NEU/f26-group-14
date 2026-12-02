// AUTH-02 (TEST-01 backfill): reset password goes email -> code -> new password.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import ResetPassword from './resetpassword'

const mock = vi.hoisted(() => ({ supabase: null }))
vi.mock('../lib/supabase', async () => {
  const { createSupabaseMock } = await import('../test/supabaseMock')
  mock.supabase = createSupabaseMock()
  return { supabase: mock.supabase }
})

beforeEach(() => {
  vi.clearAllMocks()
})

function renderReset() {
  render(
    <MemoryRouter initialEntries={['/reset-password']}>
      <Routes>
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/" element={<h1>Home page</h1>} />
      </Routes>
    </MemoryRouter>,
  )
}

// Walks through the first two steps and stops on the "new password" step.
async function reachPasswordStep(user) {
  await user.type(screen.getByLabelText(/^northeastern email/i), 'Paws@Northeastern.edu')
  await user.click(screen.getByRole('button', { name: 'Send code' }))
  await user.type(await screen.findByLabelText(/^code/i), '123456')
  await user.click(screen.getByRole('button', { name: 'Verify' }))
  await screen.findByLabelText(/^new password/i)
}

describe('Reset password', () => {
  it('goes email, then code (type recovery), then new password, and calls updateUser once', async () => {
    const user = userEvent.setup()
    renderReset()

    await reachPasswordStep(user)
    expect(mock.supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith('paws@northeastern.edu')
    expect(mock.supabase.auth.verifyOtp).toHaveBeenCalledWith({
      email: 'paws@northeastern.edu', token: '123456', type: 'recovery',
    })

    await user.type(screen.getByLabelText(/^new password/i), 'brandnew123')
    await user.type(screen.getByLabelText(/^confirm new password/i), 'brandnew123')
    await user.click(screen.getByRole('button', { name: 'Save new password' }))

    expect(mock.supabase.auth.updateUser).toHaveBeenCalledTimes(1)
    expect(mock.supabase.auth.updateUser).toHaveBeenCalledWith({ password: 'brandnew123' })
    expect(await screen.findByRole('heading', { name: 'Home page' })).toBeInTheDocument()
  })

  it('does not call updateUser when the new passwords do not match', async () => {
    const user = userEvent.setup()
    renderReset()

    await reachPasswordStep(user)
    await user.type(screen.getByLabelText(/^new password/i), 'brandnew123')
    await user.type(screen.getByLabelText(/^confirm new password/i), 'somethingelse')
    await user.click(screen.getByRole('button', { name: 'Save new password' }))

    expect(screen.getByText("Passwords don't match.")).toBeInTheDocument()
    expect(mock.supabase.auth.updateUser).not.toHaveBeenCalled()
  })

  it('does not call updateUser when the new password has no number', async () => {
    const user = userEvent.setup()
    renderReset()

    await reachPasswordStep(user)
    await user.type(screen.getByLabelText(/^new password/i), 'abcdefgh')
    await user.type(screen.getByLabelText(/^confirm new password/i), 'abcdefgh')
    await user.click(screen.getByRole('button', { name: 'Save new password' }))

    expect(screen.getByText('Password must include at least one letter and one number.')).toBeInTheDocument()
    expect(mock.supabase.auth.updateUser).not.toHaveBeenCalled()
  })
})
