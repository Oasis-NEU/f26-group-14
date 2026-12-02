// AUTH-02 (TEST-01 backfill): the "enter the code we emailed you" step.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import VerifyCodeForm from './VerifyCodeForm'

const mock = vi.hoisted(() => ({ supabase: null }))
vi.mock('../../lib/supabase', async () => {
  const { createSupabaseMock } = await import('../../test/supabaseMock')
  mock.supabase = createSupabaseMock()
  return { supabase: mock.supabase }
})

beforeEach(() => {
  vi.clearAllMocks()
})

function renderForm(props = {}) {
  const onResend = vi.fn(() => Promise.resolve({ error: null }))
  const onVerified = vi.fn()
  render(
    <VerifyCodeForm email="paws@northeastern.edu" type="email"
      onResend={onResend} onVerified={onVerified} {...props} />,
  )
  return { onResend, onVerified }
}

async function enterCode(code) {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText(/^code/i), code)
  await user.click(screen.getByRole('button', { name: 'Verify' }))
}

describe('VerifyCodeForm', () => {
  it('calls verifyOtp with the email, the code and type "email" for a new account', async () => {
    const { onVerified } = renderForm()
    await enterCode(' 123456 ')
    expect(mock.supabase.auth.verifyOtp).toHaveBeenCalledWith({
      email: 'paws@northeastern.edu', token: '123456', type: 'email',
    })
    expect(onVerified).toHaveBeenCalledTimes(1)
  })

  it('passes type "recovery" through for a password reset', async () => {
    renderForm({ type: 'recovery' })
    await enterCode('654321')
    expect(mock.supabase.auth.verifyOtp).toHaveBeenCalledWith({
      email: 'paws@northeastern.edu', token: '654321', type: 'recovery',
    })
  })

  it('shows the error and does not continue on a wrong code', async () => {
    mock.supabase.auth.verifyOtp.mockResolvedValueOnce({
      data: {}, error: { message: 'Token has expired or is invalid' },
    })
    const { onVerified } = renderForm()
    await enterCode('000000')
    expect(await screen.findByText('Token has expired or is invalid')).toBeInTheDocument()
    expect(onVerified).not.toHaveBeenCalled()
  })

  it('"Send a new code" calls onResend and says a new code was sent', async () => {
    const { onResend } = renderForm()
    await userEvent.click(screen.getByRole('button', { name: 'Send a new code' }))
    expect(onResend).toHaveBeenCalledTimes(1)
    expect(await screen.findByText(/New code sent/)).toBeInTheDocument()
    expect(mock.supabase.auth.verifyOtp).not.toHaveBeenCalled()
  })
})
