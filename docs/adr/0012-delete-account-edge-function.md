# 0012. Delete accounts with an Edge Function (hard delete, rows cascade)

- **Status:** Proposed
- **Date:** 2026-12-02
- **Owner:** Adel
- **Related tasks:** SET-05

## Context

SET-05 lets a user delete their own account from Settings. A Supabase login can only be deleted
with `auth.admin.deleteUser`, which needs the service-role key. That key bypasses RLS, so it must
never be in the browser (ADR-0002). A deleted account should also take its data with it: the
`profiles` row, every `listings` row, and the photos in the `avatars` and `listing-photos` buckets.

The schema already decides part of this. `profiles.id` and `listings.seller_id` both reference
`auth.users` with `on delete cascade` (ADR-0006), so deleting the auth user deletes those rows.
Storage files are not rows we can cascade, and Supabase won't delete a user who still owns
Storage objects.

## Options considered

1. **Edge Function with the service-role key** (`delete-account`): checks the caller's JWT, removes
   their Storage folders, then calls `deleteUser`. Pros: key stays on the server, can clean Storage
   through the Storage API, no schema change, easy to unit test with fake clients. Cons: one more
   thing to deploy; it's the team's first Edge Function.
2. **A `security definer` SQL function** (`delete_my_account()`, called with `supabase.rpc`) that
   deletes from `auth.users`. Pros: no Edge Function. Cons: needs a migration (Sanket's area), and
   it can't remove the actual Storage files, because Supabase blocks deleting `storage.objects`
   rows with SQL. Photos would be left behind.
3. **Soft delete** (an `is_deleted` flag on `profiles`, hide the user's listings). Pros: can be
   undone. Cons: the login and personal data stay around, which is the opposite of what a user
   asking to delete expects; every query and RLS policy would need the flag; needs a migration.
4. **Explicit row deletes in the function** (delete `listings` and `profiles` by hand before
   `deleteUser`). Pros: doesn't depend on the FK setting. Cons: duplicates what the cascade already
   does, and is more code to keep in sync with the schema.

## Decision

Option 1, a **hard delete** through the `delete-account` Edge Function. It removes the caller's
Storage files first, then deletes the auth user and **relies on the existing `on delete cascade`**
for `profiles` and `listings` (not option 4). The user being deleted is always the owner of the
JWT; the function never reads a user id from the request (it reads only the password, below).

## Re-authentication

A security review (MEDIUM) pointed out that a valid session alone was enough to delete an account
forever. Anyone with a minute at a laptop left signed in, or anyone holding a stolen token (for
example from an XSS bug), could do it. Deleting can't be undone, so we ask for proof that it's
really the owner, the same way Change password already asks for the current password.

- The Settings pop-up has a required **Current password** field (`type="password"`,
  `autoComplete="current-password"`). The confirm button stays disabled while it's empty. That is
  only a hint for the user. It is **not** the security check.
- The browser sends `{ password }` in the POST body. **The check is enforced on the server**, in
  `handler.ts`. After `getUser` proves who the token belongs to, the function calls
  `signInWithPassword({ email, password })` with the email **from the token**, on a fresh,
  throwaway anon-key client (`persistSession: false`), so the caller's own session isn't touched.
  The extra session this creates is ended right away with `signOut({ scope: 'local' })`.
- Missing, empty, or non-string password: `400`. Wrong password: `403 "Password is incorrect."`,
  and nothing is deleted. If Supabase Auth can't check it at all (down, rate limited): `500`, and
  nothing is deleted.
- The body is used **only** for the password. The user id still comes only from the token, and a
  `userId` in the body is ignored. The password is never logged.

Options we didn't pick: a fresh 6-digit email code, or Supabase's `reauthenticate()` (which also
emails a code). Both need working auth email first (Resend, MAIL-*). Checking how old the token is
(`iat`) doesn't help when a session was simply left open.

Known limit: the function's password checks count toward Supabase Auth's sign-in rate limits.

## Safety caps on Storage listing

The function lists a user's files before removing them. To stop a strange folder tree from
running for a very long time, listing stops at 5 sub-folders deep (`MAX_DEPTH`) or 5000 files in
total (`MAX_FILES`). Going over either cap throws, so the response is `500` and **nothing is
deleted**: every bucket is listed before any file is removed, and the user is deleted last.
Our app only writes flat `<uid>/<file>` folders, so real users never get near the caps.

## Consequences

- Deleting is permanent. There's no undo and no grace period. The confirm pop-up says so.
- Any new table that references a user (messages, interests, reports, ...) must choose its own
  `on delete` behavior, or account deletion will fail with a foreign key error. Sanket: please
  keep this in mind for MSG-* and SEC-07.
- Any new Storage bucket with per-user folders must be added to `BUCKETS` in
  `supabase/functions/delete-account/handler.ts`.
- The function has to be deployed (`supabase functions deploy delete-account`) before the
  Settings button works. Until then, the button shows an error and nothing is deleted.
- Edge Function tests use `deno test` and the `*_test.ts` name so Vitest doesn't pick them up.

## CORS (added 2026-12-02)

The function used to answer CORS with `Access-Control-Allow-Origin: *`. It now echoes the origin only for our own sites (production, this project's Vercel preview deploys, and local dev), and leaves the header off for any other site. That closes the open question from the security review. The custom domain `https://huskyexchange.org` was added for OPS-07 (2026-12-05). `www.huskyexchange.org` only redirects to it, so it isn't on the list.
