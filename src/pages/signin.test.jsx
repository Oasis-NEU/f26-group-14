// AUTH-06: when RequireAuth sends someone to /signin (their session expired, or the page needs
// an account), it passes the page they wanted as router state `{ from }`. Sign in then shows a
// short notice so the redirect doesn't feel like a random jump.
import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import SignIn from './signin'

vi.mock('../lib/supabase', async () => {
  const { createSupabaseMock } = await import('../test/supabaseMock')
  return { supabase: createSupabaseMock() }
})

// Opens SignIn the way RequireAuth would: with `state` attached to the /signin location.
function renderSignIn(state) {
  render(
    <MemoryRouter initialEntries={[{ pathname: '/signin', state }]}>
      <SignIn />
    </MemoryRouter>,
  )
}

describe('SignIn', () => {
  it('asks the user to sign in to continue when they were sent here from a protected page', () => {
    renderSignIn({ from: '/settings' })

    expect(screen.getByText('Please sign in to continue.')).toBeInTheDocument()
  })

  it('shows no notice when the user opened sign in on their own', () => {
    renderSignIn(undefined)

    expect(screen.queryByText('Please sign in to continue.')).not.toBeInTheDocument()
  })

  // You're already on Sign in, so the top-right button offers the OTHER page: Sign up.
  it('top-right button says "Sign up" and goes to /signup', () => {
    renderSignIn(undefined)

    const topRight = within(document.querySelector('.topbar')).getByRole('link')
    expect(topRight).toHaveTextContent('Sign up')
    expect(topRight).toHaveAttribute('href', '/signup')
  })
})
