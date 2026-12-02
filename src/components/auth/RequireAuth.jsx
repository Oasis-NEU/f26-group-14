import { Navigate, useLocation } from 'react-router-dom'
import { isSigningOut } from '../../lib/signOutIntent'

// Wraps a page that needs a logged-in user to access it. Sends logged-out users to /signin,
// and remembers which page they wanted so they can be sent back after signing in.
// Exception: right after the user clicks Sign out, it sends them Home instead (AUTH-06).
export default function RequireAuth({ session, loading, children }) {
  const location = useLocation()

  if (loading) {
    return <p>Loading...</p>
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
