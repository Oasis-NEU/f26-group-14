-- pgTAP tests for in-app messaging (MSG-02) and hiding seller emails (DATA-14). ADR-0011.
-- Migrations: *_messages.sql, *_messages_reply_policy_fix.sql, *_messages_body_check.sql,
--             *_data_14_hide_seller_email.sql
-- Run with: supabase test db   (needs Docker and `supabase start`; see supabase/README.md)
--
-- The same checks were also run by hand against the live project, inside transactions that were
-- rolled back (see docs/workstreams/sanket.md, 2026-12-02). How pgTAP works: see
-- data_12_profile_columns.test.sql. Error codes: 42501 = permission denied / row-level security.

begin;

create extension if not exists pgtap with schema extensions;

select plan(20);


-- ============ Three test users and one listing ============
-- S sells the fridge, B wants to buy it, O is an outsider.

insert into auth.users (id, email)
values
  ('11111111-1111-1111-1111-111111111111', 'seller@northeastern.edu'),
  ('22222222-2222-2222-2222-222222222222', 'buyer@northeastern.edu'),
  ('33333333-3333-3333-3333-333333333333', 'outsider@northeastern.edu');

insert into public.listings
  (seller_id, seller_email, title, price, category, condition, campus, meetup_location, payment_methods)
values
  ('11111111-1111-1111-1111-111111111111', 'seller@northeastern.edu',
   'Test fridge', 60, 'Furniture', 'Good', 'Boston', 'Snell Library', array['Cash']);


-- ============ 1. The buyer (8 checks) ============

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}', true);

select lives_ok(
  $$insert into public.messages (listing_id, recipient_id, body)
    values ((select id from public.listings where title = 'Test fridge'),
            '11111111-1111-1111-1111-111111111111', 'Is the fridge still available?')$$,
  'a buyer can message the seller about their listing'
);

select throws_ok(
  $$insert into public.messages (listing_id, recipient_id, body)
    values ((select id from public.listings where title = 'Test fridge'),
            '33333333-3333-3333-3333-333333333333', 'hi')$$,
  '42501', null, 'a buyer cannot message someone who is not the seller'
);

select throws_ok(
  $$insert into public.messages (listing_id, recipient_id, body)
    values ((select id from public.listings where title = 'Test fridge'),
            '22222222-2222-2222-2222-222222222222', 'hi me')$$,
  null, 'nobody can message themselves'
);

select throws_ok(
  $$insert into public.messages (listing_id, recipient_id, body)
    values ((select id from public.listings where title = 'Test fridge'),
            '11111111-1111-1111-1111-111111111111', E'\n\n\t ')$$,
  null, 'a message of only spaces, tabs, or newlines is rejected'
);

select throws_ok(
  $$insert into public.messages (listing_id, recipient_id, body)
    values ((select id from public.listings where title = 'Test fridge'),
            '11111111-1111-1111-1111-111111111111', 'x' || repeat(' ', 2000))$$,
  null, 'a message over 1000 characters is rejected, even if it is mostly spaces'
);

select throws_ok(
  $$insert into public.messages (listing_id, recipient_id, body, sender_id)
    values ((select id from public.listings where title = 'Test fridge'),
            '11111111-1111-1111-1111-111111111111', 'fake', '33333333-3333-3333-3333-333333333333')$$,
  '42501', null, 'nobody can send a message as someone else (sender_id is not insertable)'
);

select throws_ok(
  $$update public.messages set body = 'edited'$$,
  '42501', null, 'nobody can edit the text of a message'
);

select throws_ok(
  $$delete from public.messages$$,
  '42501', null, 'nobody can delete messages'
);


-- ============ 2. The seller (5 checks) ============

select set_config('request.jwt.claims',
  '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}', true);

select throws_ok(
  $$insert into public.messages (listing_id, recipient_id, body)
    values ((select id from public.listings where title = 'Test fridge'),
            '33333333-3333-3333-3333-333333333333', 'Want my fridge?')$$,
  '42501', null, 'a seller cannot message someone who never messaged them'
);

select lives_ok(
  $$insert into public.messages (listing_id, recipient_id, body)
    values ((select id from public.listings where title = 'Test fridge'),
            '22222222-2222-2222-2222-222222222222', 'Yes! Snell at 3?')$$,
  'a seller can reply to someone who messaged them about the listing'
);

select is((select count(*) from public.messages), 2::bigint, 'the seller sees both messages');

update public.messages set read_at = now() where sender_id = '22222222-2222-2222-2222-222222222222';
select is(
  (select count(*) from public.messages
    where sender_id = '22222222-2222-2222-2222-222222222222' and read_at is not null),
  1::bigint, 'the recipient can mark a message read'
);

select is(
  private.has_messaged_me((select id from public.listings where title = 'Test fridge'),
                          '22222222-2222-2222-2222-222222222222'),
  true, 'the reply helper sees that the buyer messaged this seller'
);


-- ============ 3. The buyer can't mark their own sent message read (1 check) ============

select set_config('request.jwt.claims',
  '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}', true);

update public.messages set read_at = now() where recipient_id = '11111111-1111-1111-1111-111111111111' and read_at is null;
select is(
  (select count(*) from public.messages
    where recipient_id = '11111111-1111-1111-1111-111111111111' and read_at is not null),
  1::bigint, 'only the recipient can change read_at (the buyer changed nothing)'
);


-- ============ 4. The outsider and guests (3 checks) ============

select set_config('request.jwt.claims',
  '{"sub": "33333333-3333-3333-3333-333333333333", "role": "authenticated"}', true);
select is((select count(*) from public.messages), 0::bigint, 'an outsider sees none of the messages');

set local role anon;
select throws_ok('select id from public.messages', '42501', null, 'guests cannot read messages');
select throws_ok(
  $$select private.has_messaged_me(1, '22222222-2222-2222-2222-222222222222')$$,
  '42501', null, 'guests cannot call the reply helper'
);


-- ============ 5. DATA-14: signed-in users can't read seller emails (3 checks) ============

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated", "email": "buyer@northeastern.edu"}', true);

select throws_ok('select seller_email from public.listings', '42501', null,
  'a signed-in user cannot read seller_email');
select lives_ok('select id, seller_id, title, price, campus, status from public.listings',
  'a signed-in user can still read the listing columns the app uses');
select lives_ok(
  $$insert into public.listings (title, price, category, condition, campus, meetup_location, payment_methods)
    values ('Buyer lamp', 5, 'Other', 'Good', 'Boston', 'Snell Library', array['Cash'])$$,
  'a signed-in user can still create a listing (seller_email is filled in by the database)'
);


select * from finish();

rollback;
