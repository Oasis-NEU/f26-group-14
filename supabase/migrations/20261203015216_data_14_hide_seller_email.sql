-- DATA-14: signed-in users could read every seller's email straight from the API, because
-- `authenticated` had table-wide SELECT on listings. Buyers now contact sellers through in-app
-- messages (MSG-03, ADR-0011), so nobody needs seller_email in the browser anymore.
--
-- Same approach as guests (guest_browsing.sql): column-level SELECT on every column except
-- seller_email. The column still exists and is still filled in and checked by the insert/update
-- policies (checked live: creating and editing a listing still work).
-- Any new column on listings must be added to this grant (and to anon's) to be readable.

revoke select on public.listings from authenticated;

grant select (
  id, seller_id, title, description, price, category, condition, meetup_location,
  payment_methods, photo_url, status, created_at, campus, retail_price, available_from, gone_by
) on public.listings to authenticated;
