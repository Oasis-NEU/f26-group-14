// SET-02/03/04: checks and clean-up for the move-out, payment, and notification fields on Settings.
// Pure functions (no React, no Supabase), so they're easy to test (profileValidation.test.js).
//
// The rules match the check constraints in
// supabase/migrations/20261202120000_data_12_profile_columns.sql. The database is the real lock;
// these checks are here so the student gets a clear message instead of a database error.

// Letters, numbers, "_" and "-", 1 to 30 characters, with an optional "@" in front.
const VENMO_PATTERN = /^@?[A-Za-z0-9_-]{1,30}$/
// "https://" followed by at least one character, and no spaces anywhere.
const HTTPS_PATTERN = /^https:\/\/\S+$/
const MAX_ZELLE_LENGTH = 100
const MAX_LINK_LENGTH = 500

// Today's date on the student's own calendar, as "YYYY-MM-DD" (the format <input type="date"> uses).
// We build it from the local date on purpose: toISOString() uses UTC, which in Boston is already
// "tomorrow" after 7 pm.
export function todayISO(now = new Date()) {
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0') // getMonth() counts from 0
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// Returns an error message to show, or '' when everything is fine.
// Blank fields are always fine: every one of these is optional.
// `today` is a "YYYY-MM-DD" string; tests pass a fixed one.
export function validateProfileExtras({ moveOutDate, venmoHandle, zelleContact, paymentLinkUrl }, today = todayISO()) {
  // "YYYY-MM-DD" strings sort the same way as the dates they stand for, so < works.
  if (moveOutDate && moveOutDate < today) {
    return "Move-out date can't be in the past. Pick a new date or clear it."
  }

  const venmo = venmoHandle.trim()
  if (venmo && !VENMO_PATTERN.test(venmo)) {
    return 'Venmo handle can only use letters, numbers, - and _ (up to 30 characters).'
  }

  if (zelleContact.trim().length > MAX_ZELLE_LENGTH) {
    return `Zelle email or phone must be ${MAX_ZELLE_LENGTH} characters or fewer.`
  }

  const link = paymentLinkUrl.trim()
  if (link) {
    if (!HTTPS_PATTERN.test(link) || !isParsableUrl(link)) {
      return 'Payment link must be a full https:// address, like https://buy.stripe.com/...'
    }
    if (link.length > MAX_LINK_LENGTH) {
      return `Payment link must be ${MAX_LINK_LENGTH} characters or fewer.`
    }
  }

  return ''
}

// Turns the form's values into the columns we save to `profiles`.
// Blank text becomes null ("not set"), and the Venmo handle is saved without its "@".
export function toProfileExtrasPayload({
  moveOutDate, venmoHandle, zelleContact, paymentLinkUrl, notifyNewMessages, notifyReminders,
}) {
  return {
    move_out_date: moveOutDate || null,
    venmo_handle: venmoHandle.trim().replace(/^@/, '') || null,
    zelle_contact: zelleContact.trim() || null,
    payment_link_url: paymentLinkUrl.trim() || null,
    notify_new_messages: notifyNewMessages,
    notify_reminders: notifyReminders,
  }
}

// True when the browser can read the text as a web address (catches things like "https://" alone).
function isParsableUrl(text) {
  try {
    new URL(text)
    return true
  } catch {
    return false
  }
}
