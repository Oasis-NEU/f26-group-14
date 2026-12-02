# supabase/

Database schema for HuskyExchange. Sanket owns this folder ([ADR-0006](../docs/adr/0006-data-model-and-rls.md)).

## migrations/

Every schema change is a SQL file named `YYYYMMDDHHMMSS_short_name.sql`. Files run in name order, and each one builds on the ones before it, so **never edit a migration that's already been applied.** Add a new one instead.

| File | What it does |
|---|---|
| `20261030132100_restrict_to_northeastern.sql` | Auth hook function that rejects non-`@northeastern.edu` signups |
| `20261031021300_listings.sql` | `listings` table, RLS, `listing-photos` bucket and its storage policies |
| `20261031134400_guest_browsing.sql` | Lets signed-out visitors view listings |
| `20261031140700_profiles.sql` | `profiles` table, RLS, signup trigger, avatars bucket |
| `20261031143700_campuses.sql` | Campus column on listings and profiles; updates the signup trigger |
| `20261101123100_security_fixes.sql` | Security-advisor fixes: pins the email hook's `search_path`, and blocks API calls to `rls_auto_enable` |
| `20261115180000_listing_photos_select_policy.sql` | DATA-17: owner-only SELECT policy on `listing-photos`, so `remove()` really deletes |
| `20261202120000_data_12_profile_columns.sql` | DATA-12: move-out date, payment handles, and notification preferences on `profiles`; retail price and available/gone-by dates on `listings`. **Not applied yet** (see below) |

## ⚠️ Before the first `supabase db push`

These six files were first run by hand in the Supabase SQL editor. Then, on 2026-11-01, they were moved here and given timestamps based on when each was committed. The Supabase CLI doesn't know they've already been applied, so `supabase db push` would try to run them again and fail partway through.

Run this once to mark them as applied:

```
supabase link --project-ref <ref>
supabase migration repair --status applied 20261030132100 20261031021300 20261031134400 20261031140700 20261031143700 20261101123100
supabase migration list   # every row should show both Local and Remote
```

After that, new migrations go through the normal flow: `supabase migration new <name>`, then `supabase db push`.

> **Check first:** `20261115180000_listing_photos_select_policy.sql` (DATA-17) was already applied to the live project on 2026-11-15, but it isn't in the repair command above. Run `supabase migration list` after linking. If it shows as Local only, add `20261115180000` to the `migration repair --status applied` list too, or `db push` will try to create that policy a second time and fail.

## Applying DATA-12 (for Sanket)

`20261202120000_data_12_profile_columns.sql` has **not** been run on the live project. Apply it only **after** the repair step above, and **don't** add it to the repair list (that would mark it as applied without running it).

```
supabase migration list            # every older file shows Local and Remote; 20261202120000 shows Local only
supabase db push --dry-run         # should list exactly one migration: 20261202120000
supabase db push
supabase migration list            # 20261202120000 now shows both
```

Then run the security and performance advisors (Supabase MCP `get_advisors`, or `supabase db advisors`), and check that guests still can't see the new profile columns:

```
set -a; . ./.env
curl "$VITE_SUPABASE_URL/rest/v1/profiles?select=venmo_handle" -H "apikey: $VITE_SUPABASE_PUBLISHABLE_KEY"   # 42501
curl "$VITE_SUPABASE_URL/rest/v1/listings?select=retail_price,gone_by&limit=1" -H "apikey: $VITE_SUPABASE_PUBLISHABLE_KEY"  # 200
```

The Settings fields for SET-02/03/04 read these columns, so that PR must not be deployed until this migration is live.

## Not stored in SQL

- **The email-domain hook has to be turned on in the dashboard.** Go to Authentication → Hooks → "Before User Created" → `public.restrict_to_northeastern`. The migration only creates the function.
- Auth settings (SMTP, rate limits, redirect URLs) are set in the dashboard. Write down any change you make in your workstream log.

## tests/

pgTAP tests for RLS go in `supabase/tests/` and run with `supabase test db` (needs Docker and `supabase start`). The first one is `data_12_profile_columns.test.sql`. There's no `supabase/config.toml` yet, so run `supabase init` once before the first `supabase start` (part of DATA-02). The required cases are listed in [docs/workflow/testing.md](../docs/workflow/testing.md).
