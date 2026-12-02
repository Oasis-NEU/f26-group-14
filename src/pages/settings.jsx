import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { shrinkImage } from '../lib/shrinkImage'
import { CAMPUS_NAMES } from '../lib/listingOptions'
import { deleteAccount } from '../lib/deleteAccount'
import { todayISO, toProfileExtrasPayload, validateProfileExtras } from '../lib/profileValidation'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import Avatar from '../components/ui/Avatar'
import PageShell from '../components/ui/PageShell'
import TopNav from '../components/ui/TopNav'
import Button from '../components/ui/Button'
import { MIN_PASSWORD_LENGTH, passwordProblem } from '../lib/password'
import { announceProfileUpdate } from '../lib/profileEvents'
import SignOutButton from '../components/auth/SignOutButton'
import { useSession } from '../lib/auth'



const AVATAR_SIZE = 400
const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export default function Settings() {
  // The signed-in user, from <AuthProvider> (AUTH-04). Only members reach this.
  const { session } = useSession()
  const userId = session.user.id
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [bio, setBio] = useState('')
  const [campus, setCampus] = useState('')
  const [avatarUrl, setAvatarUrl] = useState('')
  const [newAvatar, setNewAvatar] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  // SET-02: move-out date ('' = not set). SET-03: payment handles. SET-04: email preferences.
  const [moveOutDate, setMoveOutDate] = useState('')
  const [venmoHandle, setVenmoHandle] = useState('')
  const [zelleContact, setZelleContact] = useState('')
  const [paymentLinkUrl, setPaymentLinkUrl] = useState('')
  const [notifyNewMessages, setNotifyNewMessages] = useState(true)
  const [notifyReminders, setNotifyReminders] = useState(true)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  // true when `message` is a problem (shown as an alert), false when it's good news (a status).
  const [messageIsError, setMessageIsError] = useState(false)

  function showError(text) {
    setMessageIsError(true)
    setMessage(text)
  }

  function showSuccess(text) {
    setMessageIsError(false)
    setMessage(text)
  }

  useEffect(() => {
    let ignore = false

    async function load() {
      // Columns are listed by name, never '*' (see "Gotchas" in CLAUDE.md).
      const { data, error } = await supabase
        .from('profiles')
        .select('first_name, last_name, bio, avatar_url, campus, move_out_date, venmo_handle, '
          + 'zelle_contact, payment_link_url, notify_new_messages, notify_reminders')
        .eq('id', userId)
        .single()

      if (ignore) return
      if (error) {
        setMessageIsError(true)
        setMessage(error.message)
      } else {
        setFirstName(data.first_name)
        setLastName(data.last_name ?? '')
        setBio(data.bio)
        setCampus(data.campus ?? '')
        setAvatarUrl(data.avatar_url ?? '')
        // The database stores "not set" as null; the form boxes need '' instead.
        setMoveOutDate(data.move_out_date ?? '')
        setVenmoHandle(data.venmo_handle ?? '')
        setZelleContact(data.zelle_contact ?? '')
        setPaymentLinkUrl(data.payment_link_url ?? '')
        // `!== false` keeps the switch ON unless the database says it's off.
        setNotifyNewMessages(data.notify_new_messages !== false)
        setNotifyReminders(data.notify_reminders !== false)
      }
      setLoading(false)
    }

    load()
    return () => {
      ignore = true
    }
  }, [userId])

  async function handleAvatarChange(event) {
    const input = event.target
    const file = input.files[0]
    if (!file) return

    const smallFile = await shrinkImage(file, AVATAR_SIZE)

    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setNewAvatar(smallFile)
    setPreviewUrl(URL.createObjectURL(smallFile))
    input.value = ''
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (firstName.trim() === '') {
      showError('Please enter your first name.')
      return
    }
    if (newAvatar && !ALLOWED_PHOTO_TYPES.includes(newAvatar.type)) {
      showError('Profile picture must be a JPEG, PNG, or WebP image.')
      return
    }

    // SET-02/03: check the move-out date and payment handles before anything is uploaded or saved.
    // (The rules live in src/lib/profileValidation.js; the database checks them again.)
    const extras = { moveOutDate, venmoHandle, zelleContact, paymentLinkUrl, notifyNewMessages, notifyReminders }
    const extrasError = validateProfileExtras(extras)
    if (extrasError) {
      showError(extrasError)
      return
    }

    setSaving(true)
    setMessage('')

    let savedAvatarUrl = avatarUrl || null
    if (newAvatar) {
      const path = `${userId}/avatar`
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(path, newAvatar, { upsert: true, contentType: newAvatar.type })

      if (uploadError) {
        showError(uploadError.message)
        setSaving(false)
        return
      }

      const { publicUrl } = supabase.storage.from('avatars').getPublicUrl(path).data
      savedAvatarUrl = `${publicUrl}?v=${Date.now()}`
    }

    const { error } = await supabase
      .from('profiles')
      .update({
        first_name: firstName.trim(),
        last_name: lastName.trim() || null,
        campus: campus || null,
        bio: bio.trim(),
        avatar_url: savedAvatarUrl,
        // SET-02/03/04: move_out_date, venmo_handle, zelle_contact, payment_link_url,
        // notify_new_messages, notify_reminders (blanks become null, Venmo without its "@").
        ...toProfileExtrasPayload(extras),
      })
      .eq('id', userId)

    setSaving(false)
    if (error) {
      showError(error.message)
      return
    }

    setAvatarUrl(savedAvatarUrl ?? '')
    // Let the nav's profile picture (and anything else showing the profile) update right away.
    announceProfileUpdate({
      first_name: firstName.trim(),
      last_name: lastName.trim() || null,
      avatar_url: savedAvatarUrl,
    })
    setNewAvatar(null)
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl('')
    showSuccess('Saved!')
  }

  return (
    <PageShell variant="gradient">
      <TopNav />
      {loading ? (
        <p className="state">Loading...</p>
      ) : (
        <>
          <h1 className="page-title">Settings</h1>
          <p style={{ marginBottom: 16 }}>
            <Link to={`/profile/${userId}`} className="auth-footer"><u>View my profile</u></Link>
          </p>

          <div style={{ maxWidth: 560 }}>
            {/* noValidate: skip the browser's own pop-up checks (for the date's `min` and the url box),
                so our clearer messages from profileValidation.js are the ones students see. */}
            <form className="form-stack" onSubmit={handleSubmit} noValidate>
              <fieldset>
                <legend>Profile picture</legend>
                <Avatar url={previewUrl || avatarUrl} name={firstName || '?'} />
                <label className="photo-button">
                  Change picture
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleAvatarChange} />
                </label>
              </fieldset>

              <label>
                First name
                <input type="text" maxLength={50} value={firstName}
                  onChange={(e) => setFirstName(e.target.value)} />
              </label>

              <label>
                Last name (optional)
                <input type="text" maxLength={50} value={lastName}
                  onChange={(e) => setLastName(e.target.value)} />
              </label>

              <label>
                Campus (optional)
                <select value={campus} onChange={(e) => setCampus(e.target.value)}>
                  <option value="">Not set</option>
                  {CAMPUS_NAMES.map((name) => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
                <small className="form-help">Fills in automatically when you sell, and shows your campus first in the Feed.</small>
              </label>

              <label>
                Bio
                <textarea maxLength={500} placeholder="Year, major, what you usually sell..."
                  value={bio} onChange={(e) => setBio(e.target.value)} />
                <small className="form-help">{bio.length}/500</small>
              </label>

              {/* SET-02: move-out date. Can't be in the past (checked when you save). */}
              <label>
                Move-out date (optional)
                <input type="date" min={todayISO()} value={moveOutDate}
                  onChange={(e) => setMoveOutDate(e.target.value)} />
                <small className="form-help">
                  Signed-in students see a &quot;moving out soon&quot; badge on your listings as the date gets close.
                </small>
              </label>

              {/* SET-03: payment handles. Only handles and a link: NEVER card numbers, bank details,
                  or API keys (see the Backlog in docs/PROJECT_PLAN.md). Every one is optional. */}
              <section className="form-stack" aria-labelledby="payment-heading">
                <h2 id="payment-heading" className="section-heading" style={{ margin: '8px 0 0' }}>
                  Payment handles
                </h2>
                <p className="form-help">
                  Shown on your listings and visible to signed-in students only, so buyers know how to pay you
                  in person. Never enter a card number, bank details, or a password.
                </p>

                <label>
                  Venmo username (optional)
                  <input type="text" maxLength={31} placeholder="@your-venmo" autoComplete="off"
                    value={venmoHandle} onChange={(e) => setVenmoHandle(e.target.value)} />
                </label>

                <label>
                  Zelle email or phone (optional)
                  <input type="text" maxLength={100} autoComplete="off"
                    value={zelleContact} onChange={(e) => setZelleContact(e.target.value)} />
                </label>

                <label>
                  Payment link (optional)
                  <input type="url" maxLength={500} placeholder="https://buy.stripe.com/..." autoComplete="off"
                    value={paymentLinkUrl} onChange={(e) => setPaymentLinkUrl(e.target.value)} />
                  <small className="form-help">A full https:// link, like a Stripe Payment Link.</small>
                </label>
              </section>

              {/* SET-04: email preferences. Zane's emails check these before sending (MAIL-08). */}
              <fieldset>
                <legend>Email me about</legend>
                <label>
                  <input type="checkbox" checked={notifyNewMessages}
                    onChange={(e) => setNotifyNewMessages(e.target.checked)} />
                  New messages from buyers and sellers
                </label>
                <label>
                  <input type="checkbox" checked={notifyReminders}
                    onChange={(e) => setNotifyReminders(e.target.checked)} />
                  Reminders (a listing is about to expire, or your move-out date is close)
                </label>
              </fieldset>

              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save changes'}
              </Button>
            </form>

            {/* Errors are an "alert" (read out right away); "Saved!" is a "status" (read out politely).
                TODO(Austin, DS-04): swap the success message for the shared Toast once it exists. */}
            {message && (
              <p className="form-message" role={messageIsError ? 'alert' : 'status'} style={{ marginTop: 16 }}>
                {message}
              </p>
            )}

            <div style={{ marginTop: 40 }}>
              <ChangePasswordForm email={session.user.email} />
            </div>

            <div style={{ marginTop: 40 }}>
              <SignOutButton />
            </div>
          </div>

          {/* SET-05: kept outside the box above on purpose, so it doesn't collide with other
              branches that add things inside it. */}
          <div style={{ maxWidth: 560, marginTop: 56 }}>
            <DeleteAccountSection />
          </div>
        </>
      )}
    </PageShell>
  )
}


function ChangePasswordForm({ email }) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()

    if (currentPassword === '') {
      setMessage('Please enter your current password.')
      return
    }
    const weak = passwordProblem(newPassword, 'New password')
    if (weak) {
      setMessage(weak)
      return
    }
    if (newPassword !== confirmPassword) {
      setMessage("New passwords don't match.")
      return
    }
    if (newPassword === currentPassword) {
      setMessage('New password must be different from your current one.')
      return
    }

    setSaving(true)
    setMessage('')

    const { error: checkError } = await supabase.auth.signInWithPassword({ email, password: currentPassword })
    if (checkError) {
      setSaving(false)
      setMessage(checkError.code === 'invalid_credentials' ? 'Current password is incorrect.' : checkError.message)
      return
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword })
    setSaving(false)

    if (error) {
      setMessage(error.message)
    } else {
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setMessage('Password updated!')
    }
  }

  return (
    <form className="form-stack" onSubmit={handleSubmit}>
      <h2 className="section-heading" style={{ margin: '0 0 8px' }}>Change password</h2>
      <label>
        Current password
        <input type="password" autoComplete="current-password" value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)} />
      </label>
      <label>
        New password (at least {MIN_PASSWORD_LENGTH} characters, with a letter and a number)
        <input type="password" autoComplete="new-password" value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)} />
      </label>
      <label>
        Confirm new password
        <input type="password" autoComplete="new-password" value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)} />
      </label>
      <Button type="submit" variant="primary" disabled={saving}>
        {saving ? 'Saving...' : 'Update password'}
      </Button>
      {message && <p className="form-message">{message}</p>}
    </form>
  )
}

// SET-05: the "danger zone" at the bottom of Settings.
// The button only OPENS a confirm pop-up. Nothing is deleted until the user types their
// current password and clicks "Delete my account" inside it. Cancel (or Escape) closes it
// and does nothing.
//
// The password is checked on the SERVER (supabase/functions/delete-account/handler.ts), not
// here. Disabling the button while the box is empty is only a hint for the user.
function DeleteAccountSection() {
  const navigate = useNavigate()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  function openConfirm() {
    setError('')
    setConfirmOpen(true)
  }

  function closeConfirm() {
    setConfirmOpen(false)
    setError('')
    // Don't keep the password around once the pop-up is closed.
    setPassword('')
  }

  async function handleConfirm() {
    setDeleting(true)
    setError('')

    // The real work happens on the server (see src/lib/deleteAccount.js).
    const { error: deleteError } = await deleteAccount(password)

    if (deleteError) {
      // Stay on Settings with the pop-up open, so the user can read the message and retry.
      setDeleting(false)
      setError(deleteError.message)
      return
    }

    // The account is gone and we're signed out, so go to the public home page.
    navigate('/', { replace: true })
  }

  return (
    <section aria-labelledby="delete-account-heading">
      <h2 id="delete-account-heading" className="section-heading" style={{ margin: '0 0 8px' }}>
        Delete account
      </h2>
      <p className="form-help" style={{ marginBottom: 16 }}>
        Permanently delete your account, profile, listings, and photos.
      </p>
      {/* TODO(Austin): danger button variant. Uses the shared outline style until it exists. */}
      <Button variant="outline" onClick={openConfirm}>
        Delete account
      </Button>

      <ConfirmDialog
        open={confirmOpen}
        title="Delete your account?"
        confirmLabel="Delete my account"
        busyLabel="Deleting..."
        onConfirm={handleConfirm}
        onCancel={closeConfirm}
        busy={deleting}
        confirmDisabled={password === ''}
        error={error}
        danger
      >
        <p>This permanently deletes:</p>
        <ul style={{ margin: '8px 0 12px', paddingLeft: 20 }}>
          <li>your account and sign-in</li>
          <li>your profile and profile picture</li>
          <li>all your listings and their photos</li>
        </ul>
        <p><strong>This can't be undone.</strong></p>

        {/* Re-authentication: prove it's really you before anything is deleted. */}
        {/* .form-stack gives the label and box the same look as the other Settings forms. */}
        <div className="form-stack" style={{ marginTop: 16 }}>
          <label>
            Current password
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={deleting}
            />
          </label>
        </div>
      </ConfirmDialog>
    </section>
  )
}
