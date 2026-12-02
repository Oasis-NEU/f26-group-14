# 0005. School-email-only sign-in: password, plus a one-time code to verify the email

- **Status:** Accepted 2026-12-02 by Adel (AUTH-01), after checking it against the code on `main` (`d053ca6`). Revised 2026-11-01 to match what's built.
- **Date:** 2026-11-01 (accepted 2026-12-02)
- **Owner:** Adel (since the 2026-11-01 reshuffle); built by Sanket
- **Related tasks:** AUTH-01 through AUTH-08, MAIL-03

## Context

HuskyExchange only works if everyone on it is a verified Northeastern student. That's what makes meeting a stranger on campus reasonable.

The first version of this ADR proposed **passwordless** sign-in (a magic link or code every time). While building, we hit two problems with that:
- **Email deliverability.** Northeastern's Outlook silently dropped our login emails. If every sign-in needs an email, any delivery problem locks everyone out.
- **Magic links get "pre-clicked"** by Outlook's link scanner, which uses up the one-time link before the student clicks it.

## Options considered

1. **Magic link or code on every sign-in**: no passwords to store, but every login depends on email arriving.
2. **Email and password, with a one-time 6-digit code to verify the email at sign-up**: needs email once per account, and every later login works even if email is having a bad day.
3. **University SSO**: the strongest identity check, but needs approval from university IT. Too slow for this semester.

## Decision

Option 2, built on Supabase Auth:

- **Sign up** (`/signup`): first name, optional last name, optional campus, `@northeastern.edu` email, and password (at least 8 characters with at least one letter and one digit, confirmed; Supabase Auth's "Letters and digits" setting, checked first in the form by `src/lib/password.js`). Supabase emails a **6-digit code**, and the account can't sign in until the code is entered (`verifyOtp`, type `email`). "Confirm email" is turned on in Supabase.
- **Sign in** (`/signin`): email and password. Unverified accounts get a button to resend the code.
- **Forgot password** (`/reset-password`): email → 6-digit code (type `recovery`) → new password.
- **Change password** (Settings): requires the current password, which the app checks by signing in with it first.
- Email templates (Confirm signup, Reset Password) contain **only a code, no links**. That avoids Outlook's link scanner and looks less like phishing.
- **The domain is enforced on the server** with the "before user created" auth hook `public.restrict_to_northeastern`. It rejects any email that doesn't end in `@northeastern.edu`, including a missing email. The check in the form is only for UX.
- Auth emails go through custom SMTP, moving from Gmail to Resend at `mail.huskyexchange.app` (MAIL-02, MAIL-03). Update this line when MAIL-03 lands.
- **Sign out** calls `supabase.auth.signOut()`, and `<AuthProvider>` (`src/lib/auth.jsx`) hears the change through `onAuthStateChange` and clears the session everywhere. **Target (AUTH-06):** afterwards, go to `/`. **Today:** `main` (`d053ca6`) has no sign-out control. The restored button, `src/components/auth/SignOutButton.jsx` (SH-07, #13, merged into `ops-05-vitest`), goes to `/signin`. AUTH-06 changes that to `/` once #13 reaches `main`.

## Consequences

- We store password hashes (Supabase handles this) and support resets.
- Still needs working email **once per account**, plus for resets. Until Resend is verified, new students can't finish signing up. For testing, create auto-confirmed users in the Supabase dashboard.
- The change-password check happens in the browser, so it stops someone using an unlocked laptop but not someone with a stolen session token. Supabase's "Secure password change" setting can enforce it on the server once email works.
- `<RequireAuth>` guards the login-only pages and sends users back where they were after signing in (AUTH-05). The session lives in `<AuthProvider>` (`src/lib/auth.jsx`, AUTH-04), which wraps `<App />` in `src/main.jsx`. It is the only code that calls `getSession()` and `onAuthStateChange()`; `RequireAuth`, the nav and every page read `{ session, loading }` with `useSession()` instead of getting a `session` prop. The server-side hook is Sanket's (AUTH-03).
- A student who loses access to their school inbox can still sign in with their password, but can't reset it.
- **Delete account** (Settings, SET-05, PR #25) goes through the `delete-account` Edge Function, because only the service-role key can delete a login. It deletes whoever owns the JWT, never an id from the request ([ADR-0012](0012-delete-account-edge-function.md)).

### Known limits we accept (recorded at acceptance, 2026-12-02)

- **The domain check runs only when an account is created.** `restrict_to_northeastern` is a "Before User Created" hook. Changing the email later with `updateUser({ email })` doesn't go through it. Nothing in the app does this today. Closing the gap is AUTH-09.
- **The return path keeps only the pathname.** `RequireAuth` saves `location.pathname` (`src/components/auth/RequireAuth.jsx:13`), so a query string such as `/feed?campus=Boston` is lost after signing in. This is fine for now; saving `pathname + search` is a one-line follow-up if filters move into the URL (FEED-02).
- **Account enumeration.** Sign-up says an account "already exists" (`signup.jsx:58`), and sign-in says an account "isn't verified yet" (`signin.jsx:36`). Both reveal whether an email has an account. We accept this because every account is a public `@northeastern.edu` address, and clear messages matter more for a student app. Supabase's auth rate limits (SEC-07) make bulk guessing slow.
- **A finished reset code signs the user in.** `verifyOtp` with type `recovery` creates a session before the new password is saved (`VerifyCodeForm.jsx:19`). A student who stops at the new-password step stays signed in. This is acceptable, because they just proved they control the inbox.
- **Leaked-password protection (AUTH-08)** needs Supabase Pro, and the project is on the Free plan (checked 2026-12-02), so it stays off. It's an **accepted risk**: passwords need at least 8 characters with a letter and a digit (#36), but a breached password like `password1` is still allowed. Turn it on if the project moves to Pro.
