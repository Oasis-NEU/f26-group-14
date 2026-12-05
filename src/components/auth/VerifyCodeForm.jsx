import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import useAsyncAction from '../../lib/useAsyncAction'
import Button from '../ui/Button'

// The "enter the code we emailed you" step. Used by sign up, sign in, and password reset.
//   email      - the address the code was sent to
//   type       - 'email' to confirm a new account, 'recovery' for a password reset
//   onResend   - function that sends a fresh code
//   onVerified - (optional) runs after the code is accepted
export default function VerifyCodeForm({ email, type, onResend, onVerified }) {
  const [code, setCode] = useState('')
  const [message, setMessage] = useState('')

  // Verify and Send-a-new-code share one runner, so while either request is in
  // flight both buttons are locked and only the one clicked shows the spinner.
  const [runAction, busy] = useAsyncAction((work) => work())
  const [which, setWhich] = useState('')

  async function verify() {
    const { error } = await supabase.auth.verifyOtp({ email, token: code.trim(), type })

    if (error) {
      setMessage(error.message)
    } else if (onVerified) {
      onVerified()
    }
  }

  async function resend() {
    const { error } = await onResend()
    setMessage(error ? error.message : 'New code sent. Check your inbox (and Junk).')
  }

  function handleSubmit(event) {
    event.preventDefault()
    setWhich('verify')
    runAction(verify)
  }

  function handleResend() {
    setWhich('resend')
    runAction(resend)
  }

  return (
    <form className="form-stack" onSubmit={handleSubmit}>
      <p style={{ fontFamily: 'var(--mono)', fontSize: 13 }}>
        We sent a code to <strong>{email}</strong>. Check Junk if you don't see it.
      </p>

      <label>
        Code
        <input
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="Enter code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
      </label>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <Button type="submit" variant="primary" pending={busy && which === 'verify'} disabled={busy} pendingLabel="Checking...">
          Verify
        </Button>
        <Button variant="outline" onClick={handleResend} pending={busy && which === 'resend'} disabled={busy} pendingLabel="Sending...">
          Send a new code
        </Button>
      </div>

      {message && <p className="form-message">{message}</p>}
    </form>
  )
}
