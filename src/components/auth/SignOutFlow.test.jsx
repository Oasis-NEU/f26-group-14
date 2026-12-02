// AUTH-06 regression test: signing out from a page behind <RequireAuth> must land on Home (/),
// never on /signin.
//
// The bug: supabase.auth.signOut() fires SIGNED_OUT *before* it finishes. AuthProvider then sets the
// session to null, React redraws /settings, and RequireAuth redirects to /signin. SignOutButton's
// own navigate('/') could run first and then get overwritten by that redirect, so users saw the
// sign-in page instead of Home.
import { useEffect, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { TestSessionProvider } from '../../test/renderWithSession'
import RequireAuth from './RequireAuth'
import SignOutButton from './SignOutButton'

const mock = vi.hoisted(() => ({ supabase: null }))
vi.mock('../../lib/supabase', async () => {
  const { createSupabaseMock } = await import('../../test/supabaseMock')
  mock.supabase = createSupabaseMock()
  return { supabase: mock.supabase }
})

const fakeSession = { access_token: 'test-token', user: { id: 'user-1' } }

// A tiny stand-in for App.jsx: it holds the session in state, hands it to everything below
// through TestSessionProvider (like AuthProvider does in the real app), and guards /settings.
function App({ onReady }) {
  const [session, setSession] = useState(fakeSession)
  onReady(setSession)
  return (
    <TestSessionProvider session={session}>
      <Routes>
        <Route path="/" element={<h1>Home page</h1>} />
        <Route path="/signin" element={<SignInSpy />} />
        <Route
          path="/settings"
          element={
            <RequireAuth>
              <SignOutButton />
            </RequireAuth>
          }
        />
      </Routes>
    </TestSessionProvider>
  )
}

// Records every time the sign-in page appears, even for a moment. (Counting happens in an
// effect, not during render, because React components must not change things while rendering.)
const signInShown = vi.fn()
function SignInSpy() {
  useEffect(() => {
    signInShown()
  }, [])
  return <h1>Sign in page</h1>
}

describe('signing out from a protected page', () => {
  it('goes to Home and never passes through /signin', async () => {
    signInShown.mockClear()
    let setSession
    // Like the real supabase-js: clear the session (as onAuthStateChange would), let React
    // redraw, and only then report that sign-out finished.
    mock.supabase.auth.signOut.mockImplementationOnce(async () => {
      setSession(null)
      await new Promise((resolve) => setTimeout(resolve, 0))
      return { error: null }
    })

    render(
      <MemoryRouter initialEntries={['/settings']}>
        <App onReady={(fn) => { setSession = fn }} />
      </MemoryRouter>,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))

    expect(await screen.findByRole('heading', { name: 'Home page' })).toBeInTheDocument()
    expect(signInShown).not.toHaveBeenCalled()
  })
})
