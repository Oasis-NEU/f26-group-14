# delete-account (Edge Function, SET-05)

Permanently deletes **the signed-in user's own account**. Settings calls it through
[`src/lib/deleteAccount.js`](../../../src/lib/deleteAccount.js) after the user types their current
password and confirms in the pop-up.

## Why it's an Edge Function

Deleting a Supabase login (`auth.admin.deleteUser`) needs the **service-role key**. That key ignores
every RLS rule, so it must never reach the browser (CLAUDE.md, ADR-0002). An Edge Function runs on
Supabase's servers, where the key is available but invisible to users. See [ADR-0012](../../../docs/adr/0012-delete-account-edge-function.md).

## What it does

1. Accepts only `POST` (answers `OPTIONS` for the browser's CORS check, `405` for anything else).
   **CORS** only allows our own sites to read the answers: `https://huskyexchange.org` (the custom domain, OPS-07), `https://huskyexchange.vercel.app`, preview deploys (`https://huskyexchange-<id>-f26-group.vercel.app`), and `http://localhost:5173`/`5174`. If the site gets another domain, add it to `ALLOWED_ORIGINS` in `handler.ts` (with a test in `delete_test.ts`) and redeploy.
2. Reads the caller's token from the `Authorization: Bearer <jwt>` header and checks it with
   `auth.getUser(jwt)`. No header or a bad token gets `401`. **The user id and email always come
   from the token**, so nobody can delete someone else's account.
3. **Re-authentication.** Reads `{"password": "..."}` from the JSON body (the body is used for
   nothing else; a `userId` in it is ignored). A missing, empty, or non-string password gets `400`.
   The password is checked with `signInWithPassword` on a fresh, throwaway client
   (`persistSession: false`) against the email **from the token**. A wrong password gets
   `403 {"error": "Password is incorrect."}` and nothing is deleted. The password is never logged.
4. Lists every file under `<uid>/` in the `avatars` and `listing-photos` buckets (100 at a time,
   including sub-folders), then removes them. Everything is listed **before** anything is removed.
   Safety caps: at most 5 sub-folders deep (`MAX_DEPTH`) and 5000 files in total (`MAX_FILES`).
   Going over either cap returns `500` and deletes nothing.
5. Calls `auth.admin.deleteUser(uid)`. The database then deletes the user's `profiles` row and
   all their `listings` rows by itself, because both foreign keys use `on delete cascade`
   (`supabase/migrations/20261031021300_listings.sql`, `20261031140700_profiles.sql`).
6. Returns `200 {"deleted": true}`. On any failure it returns `500` with a generic message and
   logs the details (never the token) to the function logs.

Storage is cleaned **before** the user is deleted, because Supabase won't delete a user who still
owns Storage files. Every step is safe to repeat, so if it fails halfway the user can just try again.

## Files

| File | What's in it |
|---|---|
| `index.ts` | Creates the Supabase clients and the password checker (`verifyPassword`), and starts the server (`Deno.serve`) |
| `handler.ts` | All the logic. No imports, so the test can pass in fake clients |
| `delete_test.ts` | Deno tests with fake clients (named `_test.ts` so Vitest's `*.test.ts` pattern skips it) |

## Secrets

None to set. Supabase gives every Edge Function `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and
`SUPABASE_SERVICE_ROLE_KEY` automatically. **Never** paste the service-role key into code, `.env`,
or any `VITE_` variable.

## Run the tests

Needs [Deno](https://docs.deno.com/runtime/getting_started/installation/) (`brew install deno`).

```
cd supabase/functions/delete-account
deno test
```

## Deploy (ask the team first: this touches the live project)

```
supabase login
supabase link --project-ref <project-ref>      # once per computer
supabase functions deploy delete-account
```

JWT checking at Supabase's gateway stays on (the default). If calls fail with a gateway
`401 Invalid JWT` after the project moves to the new JWT signing keys, redeploy with
`--no-verify-jwt`. That's still safe, because `handler.ts` checks the token itself with `getUser`.

## Try it with curl

Use a **test account** (Supabase dashboard → Authentication → Users → Add user, "Auto Confirm User",
an `@northeastern.edu` address). This really deletes the account.

```
set -a; . ./.env; set +a

# 1. Sign in as the test user and grab their access token (needs jq).
TOKEN=$(curl -s "$VITE_SUPABASE_URL/auth/v1/token?grant_type=password" \
  -H "apikey: $VITE_SUPABASE_PUBLISHABLE_KEY" -H "Content-Type: application/json" \
  -d '{"email":"test-user@northeastern.edu","password":"<their password>"}' | jq -r .access_token)

# 2. No token: expect 401.
curl -i -X POST "$VITE_SUPABASE_URL/functions/v1/delete-account" -H "apikey: $VITE_SUPABASE_PUBLISHABLE_KEY"

# 3. Wrong method: expect 405.
curl -i "$VITE_SUPABASE_URL/functions/v1/delete-account" \
  -H "apikey: $VITE_SUPABASE_PUBLISHABLE_KEY" -H "Authorization: Bearer $TOKEN"

# 4. No password: expect 400.
curl -i -X POST "$VITE_SUPABASE_URL/functions/v1/delete-account" \
  -H "apikey: $VITE_SUPABASE_PUBLISHABLE_KEY" -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{}'

# 5. Wrong password: expect 403 {"error":"Password is incorrect."}. Nothing is deleted.
curl -i -X POST "$VITE_SUPABASE_URL/functions/v1/delete-account" \
  -H "apikey: $VITE_SUPABASE_PUBLISHABLE_KEY" -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"password":"definitely-wrong"}'

# 6. The real thing: expect 200 {"deleted":true}. The user, profile, listings, and photos are gone.
curl -i -X POST "$VITE_SUPABASE_URL/functions/v1/delete-account" \
  -H "apikey: $VITE_SUPABASE_PUBLISHABLE_KEY" -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"password":"<their password>"}'
```

The password ends up in your shell history. Use a throwaway test account, and clear the history
line afterwards if you like (`history -d <n>` in bash).

Don't paste real tokens into chats, PRs, or issues.
