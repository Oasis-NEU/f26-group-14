import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import useAsyncAction from '../lib/useAsyncAction'
import VerifyCodeForm from '../components/auth/VerifyCodeForm'
import PageShell from '../components/ui/PageShell'
import TopBar from '../components/ui/TopBar'
import Button from '../components/ui/Button'




export default function SignIn() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [unverified, setUnverified] = useState(false)
  const [needsVerifying, setNeedsVerifying] = useState(false)
  const location = useLocation()
  // True when RequireAuth redirected here and remembered the page the user wanted.
  const sentFromProtectedPage = Boolean(location.state?.from)

  // Each button that talks to Supabase runs through useAsyncAction: one request at a
  // time, and the button shows (and is disabled for) exactly as long as it's in flight.
  const [signIn, signingIn] = useAsyncAction(async () => {
    setMessage('')
    setUnverified(false)
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    })

    if (!error) return

    if (error.code === 'email_not_confirmed') {
      setMessage("Your account isn't verified yet.")
      setUnverified(true)
    } else if (error.code === 'invalid_credentials') {
      setMessage('Wrong email or password.')
    } else {
      setMessage(error.message)
    }
  })

  const [sendVerifyCode, sendingCode] = useAsyncAction(async () => {
    const cleanEmail = email.trim().toLowerCase()
    setEmail(cleanEmail)
    const { error } = await supabase.auth.resend({ type: 'signup', email: cleanEmail })
    if (error) {
      setMessage(error.message)
    } else {
      setNeedsVerifying(true)
    }
  })

  function handleSubmit(event) {
    event.preventDefault()
    signIn()
  }

  if (needsVerifying) {
    return (
      <PageShell variant="hero" decorated>
        <TopBar loginTo="/signup" label="Sign up" state={location.state} />
        <div className="form-card">
          <h1 style={{ fontSize: 32, marginBottom: 16 }}>Verify your email</h1>
          <VerifyCodeForm
            email={email}
            type="email"
            onResend={() => supabase.auth.resend({ type: 'signup', email })}
          />
        </div>
      </PageShell>
    )
  }

  return (
    <PageShell variant="hero" decorated>
      <TopBar loginTo="/signup" label="Sign up" state={location.state} />
      <div className="form-card">
        <h1 style={{ fontSize: 36, marginBottom: 24 }}>Sign in</h1>

        {/* AUTH-06: RequireAuth sends people here with state.from when they open a page that
            needs an account. That also happens when a session expires or is signed out in
            another tab: Supabase fires onAuthStateChange with no session, AuthProvider clears it,
            and RequireAuth redirects. This notice explains the jump in both cases. */}
        {sentFromProtectedPage && (
          <p className="form-message" role="status" style={{ marginBottom: 16 }}>
            Please sign in to continue.
          </p>
        )}

        <form className="form-stack" onSubmit={handleSubmit}>
          <label>
            Northeastern email
            <input
              type="email"
              autoComplete="email"
              placeholder="you@northeastern.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>

          <label>
            Password
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>

          <Button type="submit" variant="primary" size="lg" pending={signingIn} pendingLabel="Signing in...">
            Sign in
          </Button>
        </form>

        {message && <p className="form-message" style={{ marginTop: 16 }}>{message}</p>}
        {unverified && (
          <div style={{ marginTop: 12 }}>
            <Button variant="outline" onClick={sendVerifyCode} pending={sendingCode} pendingLabel="Sending code...">
              Email me a verification code
            </Button>
          </div>
        )}

        <p className="auth-footer">
          New to HuskyExchange? <Link to="/signup" state={location.state}>Create an account</Link>
        </p>
        <p className="auth-footer">
          <Link to="/reset-password">Forgot your password?</Link>
        </p>
      </div>
    </PageShell>
  )
}
