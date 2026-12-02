// AUTH-02 / AUTH-07: the site's one password rule, used by Sign up, Reset password, and
// Change password in Settings. It matches Supabase Auth's settings (Authentication → Providers
// → Email): at least 8 characters, with at least one letter and at least one digit
// ("Letters and digits"). Supabase also enforces this on its side; checking it here first just
// gives people a clear message instead of a generic "weak password" error.
// If you change the rule in the Supabase dashboard, change it here too.
export const MIN_PASSWORD_LENGTH = 8

// Returns a message saying what's wrong, or '' if the password is fine.
// `field` names it in the message, e.g. 'New password'.
export function passwordProblem(password, field = 'Password') {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `${field} must be at least ${MIN_PASSWORD_LENGTH} characters.`
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return `${field} must include at least one letter and one number.`
  }
  return ''
}
