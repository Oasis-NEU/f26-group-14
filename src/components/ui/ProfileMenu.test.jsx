// DS-03: "Log out" in the account menu must work exactly like SignOutButton (AUTH-06):
// sign out first, and only then go Home. If signing out fails, stay put and say why.
//
// The menu sits in the nav on members-only pages (like /settings), so the race test below
// copies the setup from src/components/auth/SignOutFlow.test.jsx: the fake signOut() clears the
// session BEFORE it finishes, just like the real supabase-js does.
import { useEffect, useState } from 'react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { TestSessionProvider } from '../../test/renderWithSession'
import RequireAuth from '../auth/RequireAuth'
import ProfileMenu from './ProfileMenu'

const mock = vi.hoisted(() => ({ supabase: null }))
vi.mock('../../lib/supabase', async () => {
  const { createSupabaseMock } = await import('../../test/supabaseMock')
  mock.supabase = createSupabaseMock()
  return { supabase: mock.supabase }
})

const fakeSession = { access_token: 'test-token', user: { id: 'user-1', email: 'husky@northeastern.edu' } }

// Records every time the sign-in page appears, even for a moment.
const signInShown = vi.fn()
function SignInSpy() {
  useEffect(() => {
    signInShown()
  }, [])
  return <h1>Sign in page</h1>
}

// A tiny stand-in for App.jsx + AuthProvider: it holds the session in state, shares it with
// TestSessionProvider, and guards /settings,
// where the account menu is on screen.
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
              <h1>Settings page</h1>
              <ProfileMenu />
            </RequireAuth>
          }
        />
      </Routes>
    </TestSessionProvider>
  )
}

function renderOnSettings() {
  let setSession
  render(
    <MemoryRouter initialEntries={['/settings']}>
      <App onReady={(fn) => { setSession = fn }} />
    </MemoryRouter>,
  )
  return { setSession: (value) => setSession(value) }
}

async function clickLogOut() {
  await userEvent.click(screen.getByRole('button', { name: 'Account menu' }))
  await userEvent.click(screen.getByRole('menuitem', { name: 'Log out' }))
}

beforeEach(() => {
  vi.clearAllMocks()
  signInShown.mockClear()
  // The menu loads the user's name; give it a profile.
  mock.supabase.setResult({ data: { first_name: 'Paws', last_name: 'Husky', avatar_url: null }, error: null })
})

describe('ProfileMenu log out', () => {
  it('signs out, goes Home, and never passes through /signin', async () => {
    const app = renderOnSettings()
    // Like the real supabase-js: clear the session, let React redraw, then report success.
    mock.supabase.auth.signOut.mockImplementationOnce(async () => {
      app.setSession(null)
      await new Promise((resolve) => setTimeout(resolve, 0))
      return { error: null }
    })

    await clickLogOut()

    expect(await screen.findByRole('heading', { name: 'Home page' })).toBeInTheDocument()
    expect(mock.supabase.auth.signOut).toHaveBeenCalledTimes(1)
    expect(signInShown).not.toHaveBeenCalled()
  })

  it('does not leave the page until sign-out has finished', async () => {
    renderOnSettings()
    // A sign-out that never finishes, so we can look at the page while it's still going.
    mock.supabase.auth.signOut.mockImplementationOnce(() => new Promise(() => {}))

    await clickLogOut()

    expect(mock.supabase.auth.signOut).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('heading', { name: 'Settings page' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Home page' })).not.toBeInTheDocument()
  })

  it('stays put and shows the error if signing out fails', async () => {
    renderOnSettings()
    mock.supabase.auth.signOut.mockResolvedValueOnce({ error: { message: 'Network error' } })

    await clickLogOut()

    expect(await screen.findByRole('alert')).toHaveTextContent('Network error')
    expect(screen.getByRole('heading', { name: 'Settings page' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Home page' })).not.toBeInTheDocument()
  })
})
