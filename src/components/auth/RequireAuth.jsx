import { Navigate, useLocation } from 'react-router-dom'
import { useSession } from '../../lib/auth'
import { isSigningOut } from '../../lib/signOutIntent'
import Loader from '../ui/Loader'

// Wraps a page that needs a logged-in user to access it. Sends logged-out users to /signin,
// and remembers which page they wanted so they can be sent back after signing in.
// Exception: right after the user clicks Sign out, it sends them Home instead (AUTH-06).
// It reads who is signed in from <AuthProvider> with useSession() (AUTH-04).
export default function RequireAuth({ children }) {
  const { session, loading } = useSession()
  const location = useLocation()

  if (loading) {
    return <Loader label="Checking your session" />
  }

  if (!session) {
    // The user just clicked Sign out (AUTH-06): go Home, the same place SignOutButton sends them.
    if (isSigningOut()) return <Navigate to="/" replace />
    // Otherwise the session ended on its own (expired, or signed out in another tab), or they
    // were never signed in: ask them to sign in and remember where they were going.
    return <Navigate to="/signin" replace state={{ from: location.pathname }} />
  }

  return children
}
