# 0006. Data model and row-level security

- **Status:** Proposed. Rewritten 2026-11-01 to match the live database. Zane and Austin review it in the docs-sync PR (SH-01)
- **Date:** 2026-11-01
- **Owner:** Sanket
- **Updated:** 2026-12-02 for DATA-12 (new profile and listing columns; see the tables and the owner-only note)
- **Related tasks:** DATA-01 through DATA-13, AUTH-03, SELL-01, FEED-06, MSG-02, SEC-04, TEST-01

## Context

Per ADR-0002, RLS is the only real access control we have. The first draft of this ADR proposed eight tables with lookup tables, integer cents, and move-out data. What actually got built is smaller, and it's been running since late October. This version records the **live** schema (checked against the database with the Supabase MCP on 2026-11-01) and lists what's still planned.

The SQL that created everything is in `supabase/*.sql`: `listings.sql`, `guest_browsing.sql`, `profiles.sql`, `campuses.sql`, `restrict_to_northeastern.sql`, and `security_fixes.sql`. It was applied by hand. Moving it to CLI migrations is DATA-02.

## Decision: live schema

### `listings`

| Column | Type | Notes |
|---|---|---|
| `id` | `bigint` identity PK | Used in URLs: `/listing/7` |
| `seller_id` | `uuid` not null, default `auth.uid()` | FK → `auth.users` and → `profiles` (both `on delete cascade`) |
| `seller_email` | `text` not null, default from JWT | **Never readable by guests** |
| `title` | `text` | 1–100 characters |
| `description` | `text` default `''` | ≤ 2000 characters |
| `price` | `numeric(10,2)` | ≥ 0, so free items are allowed |
| `category` | `text` | check: Textbooks, Electronics, Furniture, Clothing, Dorm & Kitchen, Other |
| `condition` | `text` | check: New, Like new, Good, Fair |
| `campus` | `text` not null | check: the 14 NEU campuses (ADR-0010) |
| `meetup_location` | `text` | Free text; the form offers per-campus spots |
| `payment_methods` | `text[]` | ≥ 1, subset of Cash, Zelle, Cash App, Venmo |
| `photo_url` | `text` null | One photo (multi-photo is DATA-13) |
| `status` | `text` default `available` | check: `available`, `sold` |
| `created_at` | `timestamptz` default `now()` | |
| `retail_price` | `numeric(10,2)` null | ≥ 0. What it cost new, for "% off retail" (DATA-12) |
| `available_from` | `date` null | When pickup can start (DATA-12) |
| `gone_by` | `date` null | When the listing expires (SELL-05). Check: `gone_by >= available_from` when both are set (DATA-12) |

Indexes: `(status, created_at desc)` for the feed, and `(seller_id)` for profile pages.

### `profiles`

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | = `auth.users.id`, `on delete cascade` |
| `first_name` | `text` | 1–50 characters (default `Husky` if missing) |
| `last_name` | `text` null | ≤ 50 characters |
| `bio` | `text` default `''` | ≤ 500 characters |
| `avatar_url` | `text` null | Public URL plus `?v=` cache-buster |
| `campus` | `text` null | Same check as `listings.campus` |
| `created_at` | `timestamptz` | |
| `move_out_date` | `date` null | Drives "moving out soon" (SET-02). "Not in the past" is checked in the form only, because a check using today's date would break old rows (DATA-12) |
| `venmo_handle` | `text` null | Check `^@?[A-Za-z0-9_-]{1,30}$`. Saved without the `@` (SET-03, DATA-12) |
| `zelle_contact` | `text` null | 1–100 characters (SET-03, DATA-12) |
| `payment_link_url` | `text` null | Must match `^https://` with no spaces, ≤ 500 characters. Never a card number or API key (SET-03, DATA-12) |
| `notify_new_messages` | `boolean` not null, default `true` | Email preference (SET-04, read by MAIL-08) (DATA-12) |
| `notify_reminders` | `boolean` not null, default `true` | Email preference (SET-04, read by MAIL-06) (DATA-12) |

The trigger `on_auth_user_created` → `public.handle_new_user()` (security definer, `search_path = ''`) inserts the profile from sign-up metadata (`first_name`, `last_name`, `campus`). An unknown campus is saved as null instead of failing the sign-up.

### Storage

| Bucket | Public read | Limit | Write rule |
|---|---|---|---|
| `listing-photos` | yes | 5 MB, JPEG/PNG/WebP | Only into your own `<uid>/` folder |
| `avatars` | yes | 2 MB, JPEG/PNG/WebP | Only `<uid>/avatar` (upsert) |

### RLS and grants

| Table | Guests (`anon`) | Signed-in users | Owner |
|---|---|---|---|
| `listings` | Read every row, **only** the columns `id, seller_id, title, description, price, retail_price, category, condition, campus, meetup_location, payment_methods, photo_url, status, available_from, gone_by, created_at` (column grants) | Read everything, including `seller_email` | Insert as yourself (`seller_id` and `seller_email` must match the JWT); update and delete your own rows |
| `profiles` | Read `id`, `first_name` only | Read everything, including payment handles, `move_out_date`, and the notification flags (see the note below) | Update your own row, only `first_name, last_name, bio, avatar_url, campus, move_out_date, venmo_handle, zelle_contact, payment_link_url, notify_new_messages, notify_reminders` |
| storage | Public URLs | — | Your own folder only |

**Owner-only columns aren't possible with column grants.** Grants are per role, and every signed-in student is the same role (`authenticated`), so a column grant can't say "only the owner may read this". DATA-12 therefore leaves `move_out_date` and the two notification flags readable by signed-in users: the move-out date has to be public to them for the badge anyway, and the two flags aren't sensitive. If they need to be private, move them to an owner-only `profile_settings` table (`id = auth.uid()` RLS).

`auth.uid()` is wrapped as `(select auth.uid())` in every policy, so Postgres evaluates it once per query.

### Why it differs from the first draft

- **Money stays `numeric(10,2)`, not integer cents.** Postgres `numeric` is exact decimal (it isn't a float), so it has the same safety as cents without converting at every boundary. Revisit only if we add real payment processing.
- **Categories, conditions, campuses, and meetup spots are `check` constraints plus a list in code**, not lookup tables. That's simpler for a fixed list. See ADR-0010.
- **Guests can browse** (product decision, 2026-10-31). They see items and first names but never emails, last names, bios, or profile campuses.
- **`interests` is replaced by messaging** (MSG-*). "Message seller" starts a conversation instead.

## Still planned (not built)

- ~~**DATA-12**~~: added in `20261202120000_data_12_profile_columns.sql` (tables above), with pgTAP tests in `supabase/tests/data_12_profile_columns.test.sql`. Waiting for Sanket to apply it after DATA-02.
- **DATA-13:** a `listing_images` table for multiple photos.
- **MSG-02:** `conversations` and `messages`, with RLS so only the two participants can read them (design in ADR-0011).
- **SEC-07:** `reports` (insert-only for signed-in users; read by the service role).

## Consequences

- **Any query a guest can trigger must list columns explicitly.** `select('*')` on `listings` or `profiles` fails for `anon`.
- Adding a category, condition, or campus means changing both the SQL `check` and `src/lib/listingOptions.js`.
- Any new table ships **with** its RLS policies in the same file or migration. Zane reviews each one (SEC-04). RLS changes ship with pgTAP tests (`docs/workflow/testing.md`). Run the Supabase security advisors after every schema change.
- **No user Stripe secret keys, ever.** If we add Stripe, we store a Payment Link URL instead (see the Backlog in the project plan).
