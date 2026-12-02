// AUTH-06 / DS-03: the one way the app signs a user out on purpose. Used by SignOutButton
// (Settings) and by "Log out" in the account menu (ProfileMenu), so both behave the same.
import { supabase } from './supabase'
import { markSigningOut, clearSigningOut } from './signOutIntent'

// Signs out, then goes Home (/). Returns { error }: null on success, or Supabase's error
// (and the user stays on the page they were on, so the caller can show the message).
//
//   navigate - the function from React Router's useNavigate()
export async function signOutAndGoHome(navigate) {
  // Tell RequireAuth this sign-out is on purpose, so it sends us Home too, not to /signin.
  // (signOut() clears the session before it returns, which makes the guard redirect early.)
  markSigningOut()
  const { error } = await supabase.auth.signOut()
  if (error) {
    // Still signed in, so forget the intent: a later expired session should go to /signin.
    clearSigningOut()
    return { error }
  }
  // Home is public, so a signed-out user can keep browsing instead of staring at a login form.
  navigate('/')
  clearSigningOut()
  return { error: null }
}
