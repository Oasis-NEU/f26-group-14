-- MSG-02 fix: the first send policy looked inside public.messages from a policy on public.messages,
-- which Postgres rejects as "infinite recursion", so nobody could send anything.
--
-- The "seller can reply" check now goes through a small helper that answers one question:
-- "has this person messaged ME (the signed-in user) about this listing?"
-- It's SECURITY DEFINER so it can read messages without re-running the policies (that's what breaks
-- the loop). It lives in a `private` schema the API doesn't expose, only ever compares against
-- auth.uid(), and only returns true/false.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.has_messaged_me(p_listing_id bigint, p_from uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.messages m
    where m.listing_id = p_listing_id
      and m.sender_id = p_from
      and m.recipient_id = (select auth.uid())
  );
$$;
revoke all on function private.has_messaged_me(bigint, uuid) from public, anon;
grant execute on function private.has_messaged_me(bigint, uuid) to authenticated;

drop policy "People can message a seller, and sellers can reply" on public.messages;
create policy "People can message a seller, and sellers can reply"
  on public.messages for insert to authenticated
  with check (
    (select auth.uid()) = sender_id
    and (
      exists (select 1 from public.listings l where l.id = listing_id and l.seller_id = recipient_id)
      or (
        exists (select 1 from public.listings l where l.id = listing_id and l.seller_id = (select auth.uid()))
        and private.has_messaged_me(listing_id, recipient_id)
      )
    )
  );
