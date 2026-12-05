// AUTH-04: the real <App /> inside the real <AuthProvider>, the same way src/main.jsx sets it up.
//
// These check that the session really comes from ONE place (AuthProvider) and that the whole
// app reacts to it:
//   1. When Supabase says SIGNED_OUT on its own (the session expired, or the user signed out in
//      another tab), a members-only page sends the user to /signin and remembers where they were.
//   2. When the user clicks "Log out", they still land on Home (/), never on /signin (AUTH-06).
//
// Patterns copied from src/components/auth/SignOutFlow.test.jsx and the shared Supabase mock.
import { useEffect } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { AuthProvider } from './lib/auth'
import App from './App'

const mock = vi.hoisted(() => ({ supabase: null }))
vi.mock('./lib/supabase', async () => {
  const { createSupabaseMock } = await import('./test/supabaseMock')
  mock.supabase = createSupabaseMock()
  return { supabase: mock.supabase }
})

// Swap the real sign-in page for a spy, so we can see every time it appears (even for a moment)
// and where it was told to send the user back to.
const signInShown = vi.fn()
vi.mock('./pages/signin', () => ({
  default: function SignInSpy() {
    const location = useLocation()
    useEffect(() => {
      signInShown()
    }, [])
    return <h1>Sign in page, return to {location.state?.from ?? 'nowhere'}</h1>
  },
}))

const fakeSession = { access_token: 'test-token', user: { id: 'user-1', email: 'husky@northeastern.edu' } }

// Pretend to be Supabase telling every listener that the auth state changed,
// e.g. emitAuthEvent('SIGNED_OUT', null). (Supabase calls each onAuthStateChange callback.)
function emitAuthEvent(event, session) {
  for (const [callback] of mock.supabase.auth.onAuthStateChange.mock.calls) {
    callback(event, session)
  }
}

// Open the app on a members-only page, signed in, and wait for the page to appear.
async function renderSignedInOnOrders() {
  mock.supabase.auth.getSession.mockResolvedValue({ data: { session: fakeSession }, error: null })
  render(
    <MemoryRouter initialEntries={['/orders']}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  )
  expect(await screen.findByRole('heading', { name: 'My Orders' })).toBeInTheDocument()
}

beforeEach(() => {
  vi.clearAllMocks()
  // Orders and the account menu both load data; empty answers are enough here.
  mock.supabase.setResult({ data: [], error: null })
})

describe('App session wiring (AUTH-04)', () => {
  it('asks Supabase for the session once and subscribes to auth changes once', async () => {
    await renderSignedInOnOrders()
    // One source of truth: only AuthProvider talks to supabase.auth, not App.jsx as well.
    expect(mock.supabase.auth.getSession).toHaveBeenCalledTimes(1)
    expect(mock.supabase.auth.onAuthStateChange).toHaveBeenCalledTimes(1)
  })

  it('sends the user to /signin when the session ends on its own (SIGNED_OUT)', async () => {
    await renderSignedInOnOrders()

    act(() => emitAuthEvent('SIGNED_OUT', null))

    expect(await screen.findByRole('heading', { name: 'Sign in page, return to /orders' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'My Orders' })).not.toBeInTheDocument()
  })

  it('still lands on Home, never /signin, after clicking Log out', async () => {
    await renderSignedInOnOrders()
    // Like the real supabase-js: announce SIGNED_OUT first, let React redraw, then finish.
    mock.supabase.auth.signOut.mockImplementationOnce(async () => {
      emitAuthEvent('SIGNED_OUT', null)
      await new Promise((resolve) => setTimeout(resolve, 0))
      return { error: null }
    })

    await userEvent.click(screen.getByRole('button', { name: 'Account menu' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Log out' }))

    // The guest Home page (its "Get started" button only shows for guests).
    expect(await screen.findByRole('link', { name: 'Get started' })).toBeInTheDocument()
    expect(mock.supabase.auth.signOut).toHaveBeenCalledTimes(1)
    expect(signInShown).not.toHaveBeenCalled()
  })
})

// DS-03: page changes cross-fade with the View Transitions API (src/lib/useRouteTransition.js),
// which keeps showing the old page for one beat after the address changes. jsdom has no View
// Transitions, so these pretend the browser does (like Chrome, Edge, and Safari).
describe('App with page transitions on', () => {
  beforeEach(() => {
    window.matchMedia = vi.fn(() => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
    // Like a real browser: the page swap runs a moment later, not inside the call.
    document.startViewTransition = vi.fn((update) => {
      const done = Promise.resolve().then(update)
      return { ready: done, finished: done }
    })
  })
  afterEach(() => {
    delete window.matchMedia
    delete document.startViewTransition
  })

  it('after signing in, goes back to the members-only page the user wanted (not Home)', async () => {
    mock.supabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null })
    render(
      <MemoryRouter initialEntries={[{ pathname: '/signin', state: { from: '/orders' } }]}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>,
    )
    expect(await screen.findByRole('heading', { name: 'Sign in page, return to /orders' })).toBeInTheDocument()

    act(() => emitAuthEvent('SIGNED_IN', fakeSession))

    expect(await screen.findByRole('heading', { name: 'My Orders' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Get started' })).not.toBeInTheDocument()
  })
})
