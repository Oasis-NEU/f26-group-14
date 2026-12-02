import { render } from '@testing-library/react'
import { AuthContext } from '../lib/auth'

// Test helpers for anything that calls useSession() (AUTH-04).
//
// In the real app, <AuthProvider> (src/lib/auth.jsx) asks Supabase who is signed in.
// In a test we usually just want to SAY who is signed in, so these put a fixed
// { session, loading } in the same box that useSession() reads from.
//
// 1. renderWithSession: render a page as a signed-in user, a guest, or "still loading".
//
//      renderWithSession(<MemoryRouter><Settings /></MemoryRouter>, { session: fakeSession })
//      renderWithSession(<MemoryRouter><Home /></MemoryRouter>, { session: null }) // a guest
//
//    `loading` defaults to false (the session is already known). Any other options
//    (like `container`) are passed straight on to Testing Library's render().
//
// 2. TestSessionProvider: the same thing as a component, for tests whose session
//    changes while they run (keep the session in useState and pass it in).
//
//      <TestSessionProvider session={session}>...</TestSessionProvider>
//
// To test the REAL <AuthProvider> (getSession + onAuthStateChange), render it with the
// Supabase mock instead; see src/lib/auth.test.jsx and src/App.test.jsx.

export function TestSessionProvider({ session = null, loading = false, children }) {
  return <AuthContext.Provider value={{ session, loading }}>{children}</AuthContext.Provider>
}

// (Fast refresh is a dev-server feature; this file only runs in tests, so mixing a helper
// function with a component here is fine.)
// eslint-disable-next-line react-refresh/only-export-components
export function renderWithSession(ui, { session = null, loading = false, ...renderOptions } = {}) {
  return render(
    <TestSessionProvider session={session} loading={loading}>
      {ui}
    </TestSessionProvider>,
    renderOptions,
  )
}
