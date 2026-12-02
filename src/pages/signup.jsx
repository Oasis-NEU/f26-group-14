import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import VerifyCodeForm from '../components/auth/VerifyCodeForm'
import { CAMPUS_NAMES } from '../lib/listingOptions'
import { isAllowedEmail } from '../lib/email'
import { MIN_PASSWORD_LENGTH, passwordProblem } from '../lib/password'
import PageShell from '../components/ui/PageShell'
import TopBar from '../components/ui/TopBar'
import Button from '../components/ui/Button'




export default function SignUp() {
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [campus, setCampus] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [codeSentTo, setCodeSentTo] = useState('')
  const location = useLocation()

  function validate(cleanEmail) {
    if (firstName.trim() === '') return 'Please enter your first name.'
    if (!isAllowedEmail(cleanEmail)) return 'Please use your Northeastern email address.'
    const weak = passwordProblem(password)
    if (weak) return weak
    if (password !== confirmPassword) return "Passwords don't match."
    return ''
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const cleanEmail = email.trim().toLowerCase()

    const problem = validate(cleanEmail)
    if (problem) {
      setMessage(problem)
      return
    }

    setLoading(true)
    setMessage('')
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: { first_name: firstName.trim(), last_name: lastName.trim(), campus },
      },
    })
    setLoading(false)

    if (error) {
      setMessage(error.message)
    } else if (data.user && data.user.identities?.length === 0) {
      setMessage('An account with this email already exists. Try signing in or resetting your password.')
    } else {
      setCodeSentTo(cleanEmail)
    }
  }

  if (codeSentTo) {
    return (
      <PageShell variant="hero" decorated>
        <TopBar loginTo="/signin" label="Sign in" state={location.state} />
        <div className="form-card">
          <h1 style={{ fontSize: 32, marginBottom: 16 }}>Verify your email</h1>
          <VerifyCodeForm
            email={codeSentTo}
            type="email"
            onResend={() => supabase.auth.resend({ type: 'signup', email: codeSentTo })}
          />
        </div>
      </PageShell>
    )
  }

  return (
    <PageShell variant="hero" decorated>
      <TopBar loginTo="/signin" label="Sign in" state={location.state} />
      <div className="form-card">
        <h1 style={{ fontSize: 32, marginBottom: 24 }}>Create your account</h1>

        <form className="form-stack" onSubmit={handleSubmit}>
          <label>
            First name
            <input type="text" autoComplete="given-name" maxLength={50} value={firstName}
              onChange={(e) => setFirstName(e.target.value)} />
          </label>
          <label>
            Last name (optional)
            <input type="text" autoComplete="family-name" maxLength={50} value={lastName}
              onChange={(e) => setLastName(e.target.value)} />
          </label>
          <label>
            Campus (optional)
            <select value={campus} onChange={(e) => setCampus(e.target.value)}>
              <option value="">Choose later</option>
              {CAMPUS_NAMES.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
          </label>
          <label>
            Northeastern email
            <input type="email" autoComplete="email" placeholder="you@northeastern.edu" value={email}
              onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label>
            Password (at least {MIN_PASSWORD_LENGTH} characters, with a letter and a number)
            <input type="password" autoComplete="new-password" value={password}
              onChange={(e) => setPassword(e.target.value)} />
          </label>
          <label>
            Confirm password
            <input type="password" autoComplete="new-password" value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)} />
          </label>

          <Button type="submit" variant="primary" size="lg" disabled={loading}>
            {loading ? 'Creating account...' : 'Create account'}
          </Button>
        </form>

        {message && <p className="form-message" style={{ marginTop: 16 }}>{message}</p>}

        <p className="auth-footer">
          Already have an account? <Link to="/signin" state={location.state}>Sign in</Link>
        </p>
      </div>
    </PageShell>
  )
}
