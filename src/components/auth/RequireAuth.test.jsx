// AUTH-05 (TEST-01 backfill): the guard around pages that need a signed-in user.
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import RequireAuth from './RequireAuth'

// Stands in for the sign-in page and shows where the guard said to come back to.
function FakeSignIn() {
  const location = useLocation()
  return <h1>Sign in page, return to {location.state?.from ?? 'nowhere'}</h1>
}

function renderGuarded({ session, loading }) {
  render(
    <MemoryRouter initialEntries={['/settings']}>
      <Routes>
        <Route
          path="/settings"
          element={
            <RequireAuth session={session} loading={loading}>
              <h1>Settings page</h1>
            </RequireAuth>
          }
        />
        <Route path="/signin" element={<FakeSignIn />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('RequireAuth', () => {
  it('sends a signed-out user to /signin and remembers the page they wanted', () => {
    renderGuarded({ session: null, loading: false })
    expect(screen.getByRole('heading', { name: 'Sign in page, return to /settings' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Settings page' })).not.toBeInTheDocument()
  })

  it('shows the page to a signed-in user', () => {
    renderGuarded({ session: { user: { id: 'u1' } }, loading: false })
    expect(screen.getByRole('heading', { name: 'Settings page' })).toBeInTheDocument()
  })

  it('shows "Loading..." and does not redirect while the session is still loading', () => {
    renderGuarded({ session: null, loading: true })
    expect(screen.getByText('Loading...')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /Sign in page/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Settings page' })).not.toBeInTheDocument()
  })
})
