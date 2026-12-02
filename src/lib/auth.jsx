import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from './supabase'

// AUTH-04: one place in the app that knows who is signed in.
//
// <AuthProvider> wraps the whole app once, in src/main.jsx. It is the ONLY place
// that calls getSession() and onAuthStateChange(), so there is one subscription
// and one source of truth for "who is signed in".
//
// It asks Supabase for the current session when the app starts, then listens for
// sign-in / sign-out changes so the session stays current.
//
// Any page or component below it calls useSession() to read { session, loading }.
// (Pages used to get `session` as a prop from App.jsx; that's gone now.)
//
//   const { session, loading } = useSession()
//   if (loading) return <p>Loading…</p>
//   if (!session) return <p>Please sign in.</p>
//
// `session` is the Supabase session object (session.user.id, session.user.email, ...)
// or null when nobody is signed in. `loading` is true only until the first
// getSession() call answers, so pages don't flash "signed out" on a refresh.

// The "shared box" that AuthProvider fills and useSession reads.
// It starts as null so useSession can tell when there's no provider above it.
// It is exported only so tests can put a fixed session in the box
// (see src/test/renderWithSession.jsx). App code should use <AuthProvider> and useSession().
// eslint-disable-next-line react-refresh/only-export-components -- the context belongs next to its provider
export const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // If the provider unmounts before getSession answers, skip the setState.
    // (Same `ignore` pattern as src/pages/profile.jsx; see Gotchas in CLAUDE.md.)
    let ignore = false
    // Set once onAuthStateChange has told us anything. Its news is always newer than
    // the first getSession() answer, so that answer must not overwrite it (for example,
    // a sign-out that happens while getSession is still loading).
    let heardAuthEvent = false

    // 1. Read the session Supabase already has saved in the browser (if any).
    async function loadSession() {
      const { data } = await supabase.auth.getSession()
      if (ignore) return
      if (!heardAuthEvent) setSession(data.session)
      setLoading(false)
    }
    loadSession()

    // 2. Keep it up to date. Supabase calls this on SIGNED_IN, SIGNED_OUT,
    //    TOKEN_REFRESHED, USER_UPDATED, and so on, always with the new session
    //    (or null after signing out).
    const { data } = supabase.auth.onAuthStateChange((_event, newSession) => {
      heardAuthEvent = true
      setSession(newSession)
    })

    // 3. Clean up when the provider goes away: stop listening.
    return () => {
      ignore = true
      data.subscription.unsubscribe()
    }
  }, [])

  return (
    <AuthContext.Provider value={{ session, loading }}>
      {children}
    </AuthContext.Provider>
  )
}

// Read the current { session, loading } from the nearest <AuthProvider>.
// eslint-disable-next-line react-refresh/only-export-components -- the hook belongs next to its provider
export function useSession() {
  const value = useContext(AuthContext)
  if (value === null) {
    throw new Error('useSession() must be used inside <AuthProvider>. Wrap the component (or the whole app, in src/main.jsx) in <AuthProvider>.')
  }
  return value
}
