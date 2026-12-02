import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { markSigningOut, clearSigningOut } from '../../lib/signOutIntent'
import Button from '../ui/Button'

// Signs the user out, then sends them to Home (/) (AUTH-06). App.jsx hears the sign-out through
// onAuthStateChange and clears the session, so the rest of the app updates on its own.
export default function SignOutButton() {
  const navigate = useNavigate()
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState('')

  async function handleSignOut() {
    setSigningOut(true)
    setError('')
    // Tell RequireAuth this sign-out is on purpose, so it sends us Home too, not to /signin.
    // (signOut() clears the session before it returns, which makes the guard redirect early.)
    markSigningOut()
    const { error: signOutError } = await supabase.auth.signOut()
    if (signOutError) {
      clearSigningOut()
      setError(signOutError.message)
      setSigningOut(false)
      return
    }
    // Home is public, so a signed-out user can keep browsing instead of staring at a login form.
    navigate('/')
    clearSigningOut()
  }

  return (
    <div>
      <Button variant="outline" onClick={handleSignOut} disabled={signingOut}>
        {signingOut ? 'Signing out...' : 'Sign out'}
      </Button>
      {error && <p className="form-message" role="alert">{error}</p>}
    </div>
  )
}
