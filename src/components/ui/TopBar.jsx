import { Link } from 'react-router-dom'
import Button from './Button'

// Minimal top bar for the landing page (1.png): just a LOGIN button on the
// right. Used when the user isn't signed in yet.
//
//   loginTo - where the button goes (default /signin)
//   label   - its text (default "Login"). Sign in passes "Sign up" and Sign up passes
//             "Sign in", so the button always offers the OTHER page (AUTH-02).
//   state   - router state to carry along, so a "return to this page after signing in"
//             path (from RequireAuth) survives switching between Sign in and Sign up
export default function TopBar({ loginTo = '/signin', label = 'Login', state }) {
  return (
    <div className="topbar">
      <Button as={Link} to={loginTo} state={state} variant="primary">
        {label}
      </Button>
    </div>
  )
}
