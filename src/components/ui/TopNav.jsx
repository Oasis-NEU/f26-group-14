import { useLayoutEffect, useRef } from 'react'
import { Link, NavLink } from 'react-router-dom'
import ProfileIcon from './ProfileIcon'
import ProfileMenu from './ProfileMenu'
import { useSession } from '../../lib/auth'
import { useMessages } from '../../lib/messagesContext'

// Logged-in top nav from screens 3-5: HuskyExchange | HotDeals | Item Browser
// | Orders | Sell | profile icon. Links are hardcoded here on purpose — the
// nav shape doesn't change per page, only the active route.
//
// It reads who is signed in with useSession() (AUTH-04), so pages just write <TopNav />.
// Signed in: the avatar opens the account menu (profile, edit profile, log out).
// Guest: it links to /signin.
const NAV_LINKS = [
  { to: '/', label: 'HotDeals' },
  { to: '/feed', label: 'Item Browser' },
  { to: '/orders', label: 'Orders' },
  { to: '/sell', label: 'Sell' },
]

export default function TopNav() {
  // Who is signed in (null for a guest), from <AuthProvider> (AUTH-04).
  const { session } = useSession()
  // Unread chat messages, shared with the chat dock (MSG-04).
  const { unreadCount } = useMessages()
  const navRef = useRef(null)

  // Publish the nav's real height as --topnav-h, so anything that floats under it
  // (like the search bar) can sit flush against it, even when the nav wraps on a phone.
  useLayoutEffect(() => {
    const nav = navRef.current
    if (!nav) return
    const publish = () => document.documentElement.style.setProperty('--topnav-h', `${nav.offsetHeight}px`)
    publish()
    // Older browsers (and the jsdom test browser) have no ResizeObserver: measure once and stop.
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(publish)
    observer.observe(nav)
    return () => observer.disconnect()
  }, [])

  return (
    <nav className="topnav" ref={navRef}>
      <Link to="/" className="topnav__brand">
        Husky<strong>Exchange</strong>
      </Link>

      <div className="topnav__links">
        {NAV_LINKS.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.to === '/'}
            className={({ isActive }) =>
              isActive ? 'topnav__link topnav__link--active' : 'topnav__link'
            }
          >
            {link.label}
          </NavLink>
        ))}
        {session && (
          <NavLink
            to="/messages"
            className={({ isActive }) => (isActive ? 'topnav__link topnav__link--active' : 'topnav__link')}
          >
            Messages
            {unreadCount > 0 && (
              <span className="chat-badge topnav__badge" aria-label={`${unreadCount} unread`}>
                {unreadCount}
              </span>
            )}
          </NavLink>
        )}
      </div>

      <div className="topnav__right">
        {session ? (
          <ProfileMenu />
        ) : (
          <ProfileIcon as={Link} to="/signin" aria-label="Sign in" />
        )}
      </div>
    </nav>
  )
}
