import { useState, useEffect } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { supabase } from './lib/supabase'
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
import './App.css'
import './motion.css'

const BOOT_MIN_MS = 600 // keep the loading screen up long enough not to flash
const BOOT_MAX_MS = 5000 // if sign-in state is slow, show the app anyway

// App shell: routing, session tracking, and the loading screen.
// Each page brings its own chrome (TopNav / TopBar from src/components/ui/),
// so there's no shared nav here anymore — this keeps the UI fully decoupled
// per page and matches the prototype where the landing page has a different
// chrome from the member pages.
function App() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [bootMinElapsed, setBootMinElapsed] = useState(false)
  const [bootTimedOut, setBootTimedOut] = useState(false)
  const location = useLocation()
  const routeLocation = useRouteTransition() // the page <Routes> shows; lags one beat so pages cross-fade
  const returnTo = location.state?.from ?? '/'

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

  const showRoutes = !loading || bootTimedOut

  // Ripples on the glass windows follow the cursor (one listener for the whole app).
  useEffect(() => startGlassRipple(), [])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })

    const { data } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const booting = !showRoutes || !bootMinElapsed

  return (
    <>
      <LoadingScreen visible={booting} />
      {!booting && <HuskyLayer />}
      {showRoutes && (
        <Routes location={routeLocation}>
          <Route path="/" element={<Home session={session} />} />
          <Route path="/feed" element={<Feed session={session} />} />
          <Route path="/orders" element={
            <RequireAuth session={session} loading={loading}>
              <Orders session={session} />
            </RequireAuth>
          } />
          <Route path="/sell" element={
            <RequireAuth session={session} loading={loading}>
              <Sell session={session} />
            </RequireAuth>
          } />
          <Route path="/sell/listings" element={
            <RequireAuth session={session} loading={loading}>
              <MyListings session={session} />
            </RequireAuth>
          } />
          <Route path="/settings" element={
            <RequireAuth session={session} loading={loading}>
              <Settings session={session} />
            </RequireAuth>
          } />
          <Route path="/listing/:id" element={<Listing session={session} />} />
          <Route path="/listing/:id/edit" element={
            <RequireAuth session={session} loading={loading}>
              <EditListing session={session} />
            </RequireAuth>
          } />
          <Route path="/profile/:id" element={
            <RequireAuth session={session} loading={loading}>
              <Profile session={session} />
            </RequireAuth>
          } />
          <Route path="/signin" element={session ? <Navigate to={returnTo} replace /> : <SignIn />} />
          <Route path="/signup" element={session ? <Navigate to={returnTo} replace /> : <SignUp />} />
          <Route path="/reset-password" element={<ResetPassword />} />
        </Routes>
      )}
    </>
  )
}

export default App
