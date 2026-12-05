import { useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { signOutAndGoHome } from '../../lib/signOut'
import { onProfileUpdate } from '../../lib/profileEvents'
import useAsyncAction from '../../lib/useAsyncAction'
import ProfileIcon from './ProfileIcon'
import { useSession } from '../../lib/auth'

// The avatar in the top-right of the nav. Clicking it opens a small menu with
// the signed-in user's name plus View profile / Edit profile / My listings /
// Log out. Closes on outside click, Escape, or navigating somewhere.
//
// Only shown to a signed-in user (TopNav gives guests a plain sign-in link instead).
// It reads the session with useSession() (AUTH-04).
export default function ProfileMenu() {
  // The signed-in user, from <AuthProvider> (AUTH-04). Only members reach this.
  const { session } = useSession()
  const [open, setOpen] = useState(false)
  const [profile, setProfile] = useState(null)
  const [logOutError, setLogOutError] = useState('')
  const wrapperRef = useRef(null)
  const buttonRef = useRef(null)
  const menuId = useId()
  const navigate = useNavigate()
  const location = useLocation()
  const userId = session.user.id

  // Name + avatar for the menu header and the circle itself.
  useEffect(() => {
    let ignore = false

    async function loadProfile() {
      const { data } = await supabase
        .from('profiles')
        .select('first_name, last_name, avatar_url')
        .eq('id', userId)
        .maybeSingle()
      if (!ignore) setProfile(data)
    }

    loadProfile()
    return () => {
      ignore = true
    }
  }, [userId])

  // When Settings saves a new name or picture, show it right away (no reload needed).
  useEffect(() => onProfileUpdate((changes) => setProfile((current) => ({ ...current, ...changes }))), [])

  // Close whenever the route changes (e.g. after picking a menu item).
  const [lastPath, setLastPath] = useState(location.pathname)
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname)
    setOpen(false)
  }

  useEffect(() => {
    if (!open) return

    function handlePointerDown(event) {
      if (!wrapperRef.current?.contains(event.target)) setOpen(false)
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  // Same as SignOutButton (AUTH-06): sign out FIRST, then go Home. signOutAndGoHome also tells
  // RequireAuth the sign-out is on purpose, so a members-only page sends us Home, not to /signin.
  // If it fails we're still signed in, so the menu stays open and shows why.
  // useAsyncAction ignores a second click while the first sign-out is still running.
  const [logOut, loggingOut] = useAsyncAction(async () => {
    setLogOutError('')
    const { error } = await signOutAndGoHome(navigate)
    if (error) setLogOutError(error.message)
  })

  const fullName = [profile?.first_name, profile?.last_name].filter(Boolean).join(' ')

  return (
    <div className="profile-menu" ref={wrapperRef}>
      <ProfileIcon
        ref={buttonRef}
        url={profile?.avatar_url}
        seed={userId}
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label="Account menu"
      />

      {open && (
        <div className="profile-menu__panel" id={menuId} role="menu">
          <div className="profile-menu__who">
            <span className="profile-menu__name">{fullName || 'Your account'}</span>
            <span className="profile-menu__email">{session.user.email}</span>
          </div>

          <Link role="menuitem" className="profile-menu__item" to={`/profile/${userId}`}>
            View profile
          </Link>
          <Link role="menuitem" className="profile-menu__item" to="/messages">
            Messages
          </Link>
          <Link role="menuitem" className="profile-menu__item" to="/settings">
            Edit profile
          </Link>
          <Link role="menuitem" className="profile-menu__item" to="/sell/listings">
            My listings
          </Link>

          <button
            type="button"
            role="menuitem"
            className="profile-menu__item profile-menu__item--logout"
            onClick={logOut}
            disabled={loggingOut}
            aria-busy={loggingOut || undefined}
          >
            {loggingOut ? 'Logging out...' : 'Log out'}
          </button>
          {logOutError && <p className="form-message" role="alert">{logOutError}</p>}
        </div>
      )}
    </div>
  )
}
