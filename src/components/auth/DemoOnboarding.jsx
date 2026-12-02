import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { isAllowedEmail } from '../../lib/email'
import PageShell from '../ui/PageShell'
import TopBar from '../ui/TopBar'
import GlassCard from '../ui/GlassCard'
import Button from '../ui/Button'

// Demo onboarding (idea from Zane's #10, rebuilt with the design system on main).
// Only shown in `npm run demo` (scripts/demo.js sets VITE_DEMO_MODE=true): guests on Home see
// what the app does, next to a sign-in form for the fake demo server. Signing in creates a
// session; AuthProvider notices it and Home switches to HotDeals on its own, so there's
// nothing to navigate to here.

// What a new student learns before signing in: the three things the app does.
const STEPS = [
  { title: 'Browse', text: 'Textbooks, furniture, and dorm gear from students on your campus.' },
  { title: 'Sell', text: 'Snap a photo, add a description, and post it in under a minute.' },
  { title: 'Meet up', text: 'Pick a public campus spot and pay in person. Never prepay.' },
]

export default function DemoOnboarding() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [signingIn, setSigningIn] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    const cleanEmail = email.trim().toLowerCase()
    if (!isAllowedEmail(cleanEmail)) {
      setError('Use your @northeastern.edu email.')
      return
    }
    if (password === '') {
      setError('Enter a password.')
      return
    }

    setSigningIn(true)
    setError('')
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: cleanEmail, password })
    if (signInError) {
      setError(signInError.message)
      setSigningIn(false)
    }
  }

  return (
    <PageShell variant="hero" decorated>
      <TopBar />
      <GlassCard variant="hero">
        <div className="hero-copy">
          <h1 className="hero-title">
            <span className="hero-title__light">Husky</span>Exchange
          </h1>
          <p className="hero-eyebrow">The marketplace for Northeastern students</p>
        </div>

        <ol className="form-stack" style={{ listStyle: 'none', padding: 0 }}>
          {STEPS.map((step, index) => (
            <li key={step.title}>
              <h2 className="section-heading" style={{ margin: 0 }}>
                {/* The number is decoration (the list already has an order), so screen
                    readers hear just the title. */}
                <span aria-hidden="true">{index + 1}. </span>
                {step.title}
              </h2>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>

        <div className="form-card">
          <form className="form-stack" onSubmit={handleSubmit} noValidate>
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
            <Button type="submit" variant="primary" size="lg" disabled={signingIn}>
              {signingIn ? 'Signing in...' : 'Sign in to the demo'}
            </Button>
          </form>
          {error && (
            <p className="form-message" role="alert" style={{ marginTop: 16 }}>
              {error}
            </p>
          )}
          <p className="auth-footer">
            Demo only: any @northeastern.edu email and any password work. Nothing here is real.
          </p>
        </div>
      </GlassCard>
    </PageShell>
  )
}
