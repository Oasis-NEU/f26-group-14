// AUTH-05 (TEST-01 backfill): the guard around pages that need a signed-in user.
import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { renderWithSession } from '../../test/renderWithSession'
import RequireAuth from './RequireAuth'

// RequireAuth reads the session with useSession() (AUTH-04), which lives next to the Supabase
// client. Swap in the fake client so the test never needs real Supabase keys.
vi.mock('../../lib/supabase', async () => {
  const { createSupabaseMock } = await import('../../test/supabaseMock')
  return { supabase: createSupabaseMock() }
})

// Stands in for the sign-in page and shows where the guard said to come back to.
function FakeSignIn() {
  const location = useLocation()
  return <h1>Sign in page, return to {location.state?.from ?? 'nowhere'}</h1>
}

function renderGuarded({ session, loading }) {
  renderWithSession(
    <MemoryRouter initialEntries={['/settings']}>
      <Routes>
        <Route
          path="/settings"
          element={
            <RequireAuth>
              <h1>Settings page</h1>
            </RequireAuth>
          }
        />
        <Route path="/signin" element={<FakeSignIn />} />
      </Routes>
    </MemoryRouter>,
    { session, loading },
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

  it('shows a loader and does not redirect while the session is still loading', () => {
    renderGuarded({ session: null, loading: true })
    expect(screen.getByRole('status')).toHaveTextContent('Checking your session')
    expect(screen.queryByRole('heading', { name: /Sign in page/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Settings page' })).not.toBeInTheDocument()
  })
})
