// HOME-01: the signed-out landing page (testing.md, the HOME-01/02 row: "Signed out: shows the
// sign-in CTA"). Guests should always have an obvious way to sign in, sign up, or just browse.
import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Home from './home'

vi.mock('../lib/supabase', async () => {
  const { createSupabaseMock } = await import('../test/supabaseMock')
  return { supabase: createSupabaseMock() }
})

function renderAsGuest() {
  render(
    <MemoryRouter>
      <Home session={null} />
    </MemoryRouter>,
  )
}

describe('Home, signed out (HOME-01)', () => {
  it('shows the HuskyExchange hero and tagline', () => {
    renderAsGuest()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('HuskyExchange')
    expect(screen.getByText('Buy and sell dorm essentials')).toBeInTheDocument()
  })

  it('shows the sign-in call to action in the top bar', () => {
    renderAsGuest()
    const signIn = within(document.querySelector('.topbar')).getByRole('link')
    expect(signIn).toHaveTextContent('Login')
    expect(signIn).toHaveAttribute('href', '/signin')
  })

  it('offers "Get started" (sign up) and "Browse" (the feed)', () => {
    renderAsGuest()
    expect(screen.getByRole('link', { name: 'Get started' })).toHaveAttribute('href', '/signup')
    expect(screen.getByRole('link', { name: 'Browse' })).toHaveAttribute('href', '/feed')
  })
})
