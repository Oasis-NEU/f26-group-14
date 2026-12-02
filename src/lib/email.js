// The form-side school email check (AUTH-02). It's only for a quick message in the form;
// the real rule is enforced on the server by the auth hook (AUTH-03).
export const SCHOOL_EMAIL_DOMAIN = '@northeastern.edu'

// True when the address ends with @northeastern.edu, ignoring case and surrounding spaces.
export function isAllowedEmail(email) {
  return email.trim().toLowerCase().endsWith(SCHOOL_EMAIL_DOMAIN)
}
