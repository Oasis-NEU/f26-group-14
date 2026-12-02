import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { signOutAndGoHome } from '../../lib/signOut'
import Button from '../ui/Button'

// Signs the user out, then sends them to Home (/) (AUTH-06). AuthProvider (src/lib/auth.jsx) hears the sign-out through
// onAuthStateChange and clears the session, so the rest of the app updates on its own.
export default function SignOutButton() {
  const navigate = useNavigate()
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState('')

  async function handleSignOut() {
    setSigningOut(true)
    setError('')
    // signOutAndGoHome (src/lib/signOut.js) signs out and goes Home. ProfileMenu's
    // "Log out" uses it too, so both buttons behave the same.
    const { error: signOutError } = await signOutAndGoHome(navigate)
    if (signOutError) {
      setError(signOutError.message)
      setSigningOut(false)
    }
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
