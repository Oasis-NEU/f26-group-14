// Demo onboarding (ported from Zane's #10, rebuilt with the design system on main): in
// `npm run demo`, guests on Home see what the app does plus a sign-in form.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import DemoOnboarding from './DemoOnboarding'

const mock = vi.hoisted(() => ({ supabase: null }))
vi.mock('../../lib/supabase', async () => {
  const { createSupabaseMock } = await import('../../test/supabaseMock')
  mock.supabase = createSupabaseMock()
  return { supabase: mock.supabase }
})

async function fillAndSubmit(email, password) {
  const user = userEvent.setup()
  render(
    <MemoryRouter>
      <DemoOnboarding />
    </MemoryRouter>,
  )
  if (email) await user.type(screen.getByLabelText(/northeastern email/i), email)
  if (password) await user.type(screen.getByLabelText(/^password/i), password)
  await user.click(screen.getByRole('button', { name: 'Sign in to the demo' }))
}

describe('DemoOnboarding', () => {
  beforeEach(() => vi.clearAllMocks())

  it('explains the three things the app does', () => {
    render(
      <MemoryRouter>
        <DemoOnboarding />
      </MemoryRouter>,
    )
    for (const step of ['Browse', 'Sell', 'Meet up']) {
      expect(screen.getByRole('heading', { name: step })).toBeInTheDocument()
    }
  })

  it('rejects a non-Northeastern email without calling Supabase', async () => {
    await fillAndSubmit('paws@gmail.com', 'anything')
    expect(screen.getByRole('alert')).toHaveTextContent('Use your @northeastern.edu email.')
    expect(mock.supabase.auth.signInWithPassword).not.toHaveBeenCalled()
  })

  it('asks for a password', async () => {
    await fillAndSubmit('paws@northeastern.edu', '')
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a password.')
    expect(mock.supabase.auth.signInWithPassword).not.toHaveBeenCalled()
  })

  it('signs in with the cleaned-up email', async () => {
    await fillAndSubmit('  Paws@Northeastern.edu ', 'demo')
    expect(mock.supabase.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'paws@northeastern.edu',
      password: 'demo',
    })
  })

  it('shows the error when signing in fails', async () => {
    mock.supabase.auth.signInWithPassword.mockResolvedValueOnce({ data: {}, error: { message: 'Demo server not running' } })
    await fillAndSubmit('paws@northeastern.edu', 'demo')
    expect(await screen.findByRole('alert')).toHaveTextContent('Demo server not running')
  })
})
