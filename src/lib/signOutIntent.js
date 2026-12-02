// AUTH-06: remembers that the user CHOSE to sign out (clicked Sign out), so the route guard
// can tell that apart from a session that expired on its own.
//
// Why it's needed: supabase.auth.signOut() clears the session before it finishes. On a page
// behind <RequireAuth>, that makes the guard redirect right away, and its redirect could win
// over SignOutButton's navigate('/'). With this flag, both send the user to the same place (Home),
// so it no longer matters which one runs last. An expired session (no click) still goes to /signin.
let signingOut = false

export function markSigningOut() {
  signingOut = true
}

export function clearSigningOut() {
  signingOut = false
}

export function isSigningOut() {
  return signingOut
}
