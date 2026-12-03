import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useSession } from './lib/auth'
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

// App shell: just routing.
// Who is signed in comes from <AuthProvider> (src/lib/auth.jsx, set up in main.jsx).
// Pages, RequireAuth, and the nav read it themselves with useSession(), so nothing
// here passes `session` down as a prop anymore (AUTH-04).
// Each page brings its own chrome (TopNav / TopBar from src/components/ui/),
// so there's no shared nav here — this keeps the UI fully decoupled
// per page and matches the prototype where the landing page has a different
// chrome from the member pages.
function App() {
  // App only needs the session for one thing: sending an already signed-in user
  // away from /signin and /signup, back to where they were going.
  const { session } = useSession()
  const location = useLocation()
  const returnTo = location.state?.from ?? '/'

  return (
    <>
    <Routes>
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
    {/* The mini chat in the bottom-right corner, on every page for signed-in users (MSG-04). */}
    <ChatDock />
    </>
  )
}

export default App
