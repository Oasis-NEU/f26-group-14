import { useEffect, useState } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useSession } from './lib/auth'
import useRouteTransition from './lib/useRouteTransition'
import startGlassRipple from './lib/glassRipple'
import LoadingScreen from './components/ui/LoadingScreen'
import HuskyLayer from './components/ui/HuskyLayer'
import RequireAuth from './components/auth/RequireAuth'
import Home from './pages/home'
import Feed from './pages/feed'
import Sell from './pages/sell'
import MyListings from './pages/mylistings'
import Orders from './pages/orders'
import Settings from './pages/settings'
import SignIn from './pages/signin'
import SignUp from './pages/signup'
import ResetPassword from './pages/resetpassword'
import Profile from './pages/profile'
import Listing from './pages/listing'
import EditListing from './pages/editlisting'
import Terms from './pages/terms'
import ChatDock from './components/messages/ChatDock'
import Messages from './pages/messages'
import './App.css'
import './motion.css'

const BOOT_MIN_MS = 600 // keep the loading screen up long enough not to flash
const BOOT_MAX_MS = 5000 // if sign-in state is slow, show the app anyway

// App shell: routing, the loading screen, and the app-wide motion (page cross-fades,
// huskies, glass ripples).
// Who is signed in comes from <AuthProvider> (src/lib/auth.jsx, set up in main.jsx).
// Pages, RequireAuth, and the nav read it themselves with useSession(), so nothing
// here passes `session` down as a prop (AUTH-04).
// Each page brings its own chrome (TopNav / TopBar from src/components/ui/),
// so there's no shared nav here — this keeps the UI fully decoupled
// per page and matches the prototype where the landing page has a different
// chrome from the member pages.
function App() {
  // `session` sends an already signed-in user away from /signin and /signup. `loading` keeps
  // the loading screen up until AuthProvider knows who is signed in.
  const { session, loading } = useSession()
  const [bootMinElapsed, setBootMinElapsed] = useState(false)
  const [bootTimedOut, setBootTimedOut] = useState(false)
  const routeLocation = useRouteTransition() // the page <Routes> shows; lags one beat so pages cross-fade
  // Where to send a user who signs in on /signin or /signup. Read from the page <Routes> is
  // showing, not the real address: while the cross-fade keeps /signin up for one more beat, the
  // real address is already the new page and has no `from`, which would redirect again to Home.
  const returnTo = routeLocation.state?.from ?? '/'

  // Cover the app until we know who is signed in, so a signed-in user never
  // sees the guest page flash first. Stays up at least BOOT_MIN_MS, and gives
  // up waiting after BOOT_MAX_MS.
  useEffect(() => {
    const minTimer = setTimeout(() => setBootMinElapsed(true), BOOT_MIN_MS)
    const maxTimer = setTimeout(() => setBootTimedOut(true), BOOT_MAX_MS)
    return () => {
      clearTimeout(minTimer)
      clearTimeout(maxTimer)
    }
  }, [])

  // Ripples on the glass windows follow the cursor (one listener for the whole app).
  useEffect(() => startGlassRipple(), [])

  const showRoutes = !loading || bootTimedOut
  const booting = !showRoutes || !bootMinElapsed

  return (
    <>
      <LoadingScreen visible={booting} />
      {!booting && <HuskyLayer />}
      {showRoutes && (
        <Routes location={routeLocation}>
          <Route path="/" element={<Home />} />
          <Route path="/feed" element={<Feed />} />
          <Route path="/messages" element={<RequireAuth><Messages /></RequireAuth>} />
          <Route path="/orders" element={<RequireAuth><Orders /></RequireAuth>} />
          <Route path="/sell" element={<RequireAuth><Sell /></RequireAuth>} />
          <Route path="/sell/listings" element={<RequireAuth><MyListings /></RequireAuth>} />
          <Route path="/settings" element={<RequireAuth><Settings /></RequireAuth>} />
          <Route path="/listing/:id" element={<Listing />} />
          <Route path="/listing/:id/edit" element={<RequireAuth><EditListing /></RequireAuth>} />
          <Route path="/profile/:id" element={<RequireAuth><Profile /></RequireAuth>} />
          <Route path="/signin" element={session ? <Navigate to={returnTo} replace /> : <SignIn />} />
          <Route path="/signup" element={session ? <Navigate to={returnTo} replace /> : <SignUp />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/terms" element={<Terms />} />
        </Routes>
      )}
      {/* The mini chat in the bottom-right corner, on every page for signed-in users (MSG-04). */}
      <ChatDock />
    </>
  )
}

export default App
