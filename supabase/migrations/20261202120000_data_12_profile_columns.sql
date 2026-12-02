-- DATA-12: the plan-era columns that SET-02/03/04, SELL-05, and MAIL-06 are waiting on.
--
--   profiles: move_out_date, venmo_handle, zelle_contact, payment_link_url,
--             notify_new_messages, notify_reminders
--   listings: retail_price, available_from, gone_by
--
-- Apply this AFTER the DATA-02 `supabase migration repair` step (see supabase/README.md),
-- with `supabase db push`. It is NOT one of the hand-applied files, so don't mark it as applied.
--
-- Every new column is nullable or has a default, so existing rows stay valid and nothing
-- else in the app breaks before the new Settings fields ship.
--
-- Who can read what (the short version; ADR-0006 has the full table):
--   * Guests (anon) get NONE of the new profile columns. They still only see id and first_name.
--   * Signed-in users can read every profiles column today (a table-wide grant), so they can
--     read the new ones too. That is what SET-03 wants for payment handles ("visible to signed-in
--     students") and what the "moving out soon" badge needs for move_out_date. See the note in
--     section 3 about the notification preferences.
--   * Guests CAN read the three new listings columns, like price and campus, because they
--     describe the item, not the person.


-- ============ 1. New profile columns ============

alter table public.profiles
  -- SET-02: the day the student moves out. Drives the "moving out soon" badge.
  -- No "can't be in the past" check here: a check that uses today's date would make old rows
  -- invalid as time passes. The Settings form checks it instead (src/lib/profileValidation.js).
  add column move_out_date date,

  -- SET-03: payment handles, shown on the seller's listings. All optional (null = not set).
  -- Venmo usernames are letters, numbers, "_" and "-", up to 30 characters. The "@" is optional
  -- here; the Settings page saves the handle without it.
  add column venmo_handle text
    constraint profiles_venmo_handle_format
    check (venmo_handle ~ '^@?[A-Za-z0-9_-]{1,30}$'),

  -- Zelle uses an email or a phone number. We only cap the length (1 to 100 characters),
  -- because the format varies and a wrong one only hurts the seller.
  add column zelle_contact text
    constraint profiles_zelle_contact_length
    check (char_length(zelle_contact) between 1 and 100),

  -- A payment page link (for example a Stripe Payment Link). Must be https://, no spaces,
  -- at most 500 characters. NEVER a card number or an API key (see the Backlog in the plan).
  add column payment_link_url text
    constraint profiles_payment_link_url_https
    check (payment_link_url ~ '^https://[^[:space:]]+$' and char_length(payment_link_url) <= 500),

  -- SET-04: email preferences. On by default, so nobody silently stops getting messages.
  -- Zane's email functions (MAIL-06, MAIL-08) read these with the service role.
  add column notify_new_messages boolean not null default true,
  add column notify_reminders boolean not null default true;


-- ============ 2. Profile grants ============

-- Guests: keep them at exactly (id, first_name). They never had a table-wide grant on profiles
-- (profiles.sql revoked it), so new columns are already hidden from them. This revoke changes
-- nothing; it is here so a reader can see on purpose that guests don't get these columns.
revoke select (move_out_date, venmo_handle, zelle_contact, payment_link_url,
               notify_new_messages, notify_reminders)
  on public.profiles from anon;

-- Signed-in users: let them CHANGE the new columns. Updates on profiles are column-by-column
-- (profiles.sql and campuses.sql), so without this line Settings could read the columns but
-- never save them. The existing RLS policy "Users can update their own profile" still limits
-- every update to the user's own row (id = auth.uid()), so nobody can edit someone else's.
grant update (move_out_date, venmo_handle, zelle_contact, payment_link_url,
              notify_new_messages, notify_reminders)
  on public.profiles to authenticated;


-- ============ 3. A note on "owner-only" columns ============
--
-- Postgres column grants are per ROLE, not per row. Every signed-in student uses the same role
-- (authenticated), so a column grant can't say "only the owner may read this column". The only
-- ways to do that are a separate owner-only table, a view, or a function. We chose not to here:
--   * move_out_date has to be readable by other students anyway, for the "moving out soon" badge.
--   * notify_new_messages / notify_reminders are two true/false flags. Another student seeing
--     them reveals nothing sensitive, and moving them to their own table would add a table, its
--     RLS, and a row-per-user trigger for very little gain.
-- If the team decides these must be private, the follow-up is a profile_settings table with
-- "id = auth.uid()" RLS for select and update. Sanket to decide (see the PR description).


-- ============ 4. New listings columns ============

alter table public.listings
  -- SELL-01 / DS-05: what the item cost new, so cards can show "70% off retail". Optional.
  -- Same type and rule as price: exact money (numeric(10,2), ADR-0006), never negative.
  add column retail_price numeric(10, 2)
    constraint listings_retail_price_not_negative
    check (retail_price >= 0),

  -- SELL-05: the window the item can be picked up in. Both optional.
  -- gone_by is the date the listing expires (SELL-05 hides it after that).
  add column available_from date,
  add column gone_by date;

-- If both dates are set, the item can't be gone before it's available. If either one is empty
-- (null), the check passes, because "null >= something" is unknown, and Postgres only rejects
-- a check that is false.
alter table public.listings
  add constraint listings_gone_by_after_available_from
  check (gone_by >= available_from);


-- ============ 5. Listings grants ============

-- Guests read listings column-by-column (guest_browsing.sql). Like price and campus, these are
-- facts about the item, not about the seller, so guests may see them (the Feed shows them).
grant select (retail_price, available_from, gone_by) on public.listings to anon;

-- Signed-in users already have table-wide select, insert, and update on listings, so they get
-- these columns automatically. The existing RLS policies still allow writes only on your own
-- listings. (Narrowing those table-wide grants is DATA-14 / DATA-15, not this migration.)
