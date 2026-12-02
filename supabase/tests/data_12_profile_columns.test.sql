-- pgTAP tests for DATA-12 (supabase/migrations/20261202120000_data_12_profile_columns.sql).
-- Run with: supabase test db   (needs Docker and `supabase start`, so a local copy of the database)
--
-- How these tests work, for anyone new to pgTAP:
--   * Everything runs inside one transaction (begin ... rollback), so nothing is saved.
--   * plan(n) says how many checks follow. The run fails if the count is off.
--   * "set local role anon" makes the next queries run as a signed-out guest.
--     "set local role authenticated" plus a fake JWT (request.jwt.claims) runs them as a signed-in
--     user, and auth.uid() returns that JWT's "sub".
--   * throws_ok(sql, code) passes when the SQL fails with that Postgres error code:
--       42501 = permission denied (a grant is missing)
--       23514 = a check constraint said no
--   * lives_ok(sql) passes when the SQL runs without an error.

begin;

create extension if not exists pgtap with schema extensions;

select plan(41);


-- ============ Two test users ============
-- Inserting into auth.users fires on_auth_user_created, which creates their profiles rows.

insert into auth.users (id, email)
values
  ('11111111-1111-1111-1111-111111111111', 'owner@northeastern.edu'),
  ('22222222-2222-2222-2222-222222222222', 'other@northeastern.edu');

-- A listing owned by the first user, for the listings checks.
insert into public.listings
  (seller_id, seller_email, title, price, category, condition, campus, meetup_location, payment_methods)
values
  ('11111111-1111-1111-1111-111111111111', 'owner@northeastern.edu',
   'Desk lamp', 10, 'Dorm & Kitchen', 'Good', 'Boston', 'Snell Library', array['Cash']);


-- ============ 1. The columns exist, with the right types (12 checks) ============

select col_type_is('public', 'profiles', 'move_out_date', 'date', 'profiles.move_out_date is a date');
select col_type_is('public', 'profiles', 'venmo_handle', 'text', 'profiles.venmo_handle is text');
select col_type_is('public', 'profiles', 'zelle_contact', 'text', 'profiles.zelle_contact is text');
select col_type_is('public', 'profiles', 'payment_link_url', 'text', 'profiles.payment_link_url is text');
select col_type_is('public', 'profiles', 'notify_new_messages', 'boolean', 'profiles.notify_new_messages is boolean');
select col_type_is('public', 'profiles', 'notify_reminders', 'boolean', 'profiles.notify_reminders is boolean');
select col_type_is('public', 'listings', 'retail_price', 'numeric(10,2)', 'listings.retail_price is numeric(10,2)');
select col_type_is('public', 'listings', 'available_from', 'date', 'listings.available_from is a date');
select col_type_is('public', 'listings', 'gone_by', 'date', 'listings.gone_by is a date');

-- A brand-new user starts with both email preferences ON.
select is(
  (select notify_new_messages from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  true, 'new users get new-message emails by default'
);
select is(
  (select notify_reminders from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  true, 'new users get reminder emails by default'
);
select col_not_null('public', 'profiles', 'notify_new_messages', 'notify_new_messages can never be empty');


-- ============ 2. Guests (anon) can't read the new profile columns (8 checks) ============

set local role anon;

select throws_ok('select move_out_date from public.profiles', '42501', null,
  'anon can''t read move_out_date');
select throws_ok('select venmo_handle from public.profiles', '42501', null,
  'anon can''t read venmo_handle');
select throws_ok('select zelle_contact from public.profiles', '42501', null,
  'anon can''t read zelle_contact');
select throws_ok('select payment_link_url from public.profiles', '42501', null,
  'anon can''t read payment_link_url');
select throws_ok('select notify_new_messages from public.profiles', '42501', null,
  'anon can''t read notify_new_messages');
select throws_ok('select notify_reminders from public.profiles', '42501', null,
  'anon can''t read notify_reminders');

-- Guests still see what they saw before (id, first_name), and nothing more.
select lives_ok('select id, first_name from public.profiles', 'anon can still read id and first_name');

-- Guests can't write the new columns either.
select throws_ok(
  $$update public.profiles set venmo_handle = 'guest' where id = '11111111-1111-1111-1111-111111111111'$$,
  '42501', null, 'anon can''t update venmo_handle'
);


-- ============ 3. Guests CAN read the new listings columns (1 check) ============

select lives_ok('select retail_price, available_from, gone_by from public.listings',
  'anon can read retail_price, available_from, gone_by (like price)');

reset role;


-- ============ 4. The owner can update their own new columns (3 checks) ============

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}', true);

select lives_ok(
  $$update public.profiles
      set move_out_date = '2027-05-01',
          venmo_handle = 'paws-husky_1',
          zelle_contact = 'owner@northeastern.edu',
          payment_link_url = 'https://buy.stripe.com/test_abc123',
          notify_new_messages = false,
          notify_reminders = false
    where id = '11111111-1111-1111-1111-111111111111'$$,
  'the owner can update all six new profile columns'
);
select is(
  (select venmo_handle from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  'paws-husky_1', 'the owner''s Venmo handle was saved'
);
select is(
  (select notify_new_messages from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  false, 'the owner turned off new-message emails'
);


-- ============ 5. Another signed-in user can't change them (3 checks) ============

select set_config('request.jwt.claims',
  '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}', true);

-- RLS doesn't raise an error here: it just hides the row, so the update changes 0 rows.
-- So we run it, then check that nothing changed.
select lives_ok(
  $$update public.profiles
      set venmo_handle = 'thief', payment_link_url = 'https://evil.example/pay'
    where id = '11111111-1111-1111-1111-111111111111'$$,
  'another user''s update runs but matches no rows'
);
select is(
  (select venmo_handle from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  'paws-husky_1', 'another user can''t change the owner''s Venmo handle'
);
select is(
  (select payment_link_url from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  'https://buy.stripe.com/test_abc123', 'another user can''t change the owner''s payment link'
);

reset role;


-- ============ 6. Check constraints reject bad values (14 checks) ============
-- Run as the table owner, so only the check constraints can stop these.

-- Venmo: letters, numbers, "_" and "-", 1 to 30 characters, optional "@".
select lives_ok(
  $$update public.profiles set venmo_handle = '@Paws_Husky-2' where id = '22222222-2222-2222-2222-222222222222'$$,
  'a Venmo handle with a leading @ is allowed'
);
select throws_ok(
  $$update public.profiles set venmo_handle = 'has space' where id = '22222222-2222-2222-2222-222222222222'$$,
  '23514', null, 'a Venmo handle with a space is rejected'
);
select throws_ok(
  $$update public.profiles set venmo_handle = 'bad!handle' where id = '22222222-2222-2222-2222-222222222222'$$,
  '23514', null, 'a Venmo handle with punctuation is rejected'
);
select throws_ok(
  $$update public.profiles set venmo_handle = repeat('a', 31) where id = '22222222-2222-2222-2222-222222222222'$$,
  '23514', null, 'a Venmo handle over 30 characters is rejected'
);
select throws_ok(
  $$update public.profiles set venmo_handle = '' where id = '22222222-2222-2222-2222-222222222222'$$,
  '23514', null, 'an empty Venmo handle is rejected (use null for "not set")'
);

-- Zelle: 1 to 100 characters.
select throws_ok(
  $$update public.profiles set zelle_contact = '' where id = '22222222-2222-2222-2222-222222222222'$$,
  '23514', null, 'an empty Zelle contact is rejected'
);
select throws_ok(
  $$update public.profiles set zelle_contact = repeat('a', 101) where id = '22222222-2222-2222-2222-222222222222'$$,
  '23514', null, 'a Zelle contact over 100 characters is rejected'
);

-- Payment link: https:// only, no spaces, at most 500 characters.
select throws_ok(
  $$update public.profiles set payment_link_url = 'http://pay.example/me' where id = '22222222-2222-2222-2222-222222222222'$$,
  '23514', null, 'an http:// payment link is rejected'
);
select throws_ok(
  $$update public.profiles set payment_link_url = 'javascript:alert(1)' where id = '22222222-2222-2222-2222-222222222222'$$,
  '23514', null, 'a javascript: payment link is rejected'
);
select throws_ok(
  $$update public.profiles set payment_link_url = 'https://pay.example/a b' where id = '22222222-2222-2222-2222-222222222222'$$,
  '23514', null, 'a payment link with a space is rejected'
);
select throws_ok(
  $$update public.profiles set payment_link_url = 'https://' || repeat('a', 500) where id = '22222222-2222-2222-2222-222222222222'$$,
  '23514', null, 'a payment link over 500 characters is rejected'
);

-- Listings: retail price can't be negative; gone_by can't be before available_from.
select throws_ok(
  $$update public.listings set retail_price = -1 where title = 'Desk lamp'$$,
  '23514', null, 'a negative retail price is rejected'
);
select throws_ok(
  $$update public.listings set available_from = '2027-05-10', gone_by = '2027-05-01' where title = 'Desk lamp'$$,
  '23514', null, 'gone_by before available_from is rejected'
);
select lives_ok(
  $$update public.listings set available_from = '2027-05-01', gone_by = null where title = 'Desk lamp'$$,
  'available_from alone (no gone_by) is allowed'
);


select * from finish();

rollback;
