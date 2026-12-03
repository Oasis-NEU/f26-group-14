-- MSG-02: in-app messages between a buyer and a seller about one listing (ADR-0011).
-- A "conversation" is all messages for one listing between the same two people.

create table public.messages (
  id bigint generated always as identity primary key,
  listing_id bigint not null references public.listings (id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  constraint messages_not_to_self check (sender_id <> recipient_id)
);

-- Your inbox and sent messages, newest first; and cascades when a listing is deleted.
create index messages_recipient_created_idx on public.messages (recipient_id, created_at desc);
create index messages_sender_created_idx on public.messages (sender_id, created_at desc);
create index messages_listing_idx on public.messages (listing_id);

alter table public.messages enable row level security;

-- Guests get nothing. Signed-in users can read (RLS narrows it to their own messages), can only
-- choose listing_id / recipient_id / body when sending (sender_id and created_at always come from
-- the defaults), and can only change read_at.
revoke all on public.messages from anon, authenticated;
grant select on public.messages to authenticated;
grant insert (listing_id, recipient_id, body) on public.messages to authenticated;
grant update (read_at) on public.messages to authenticated;

create policy "People can read their own messages"
  on public.messages for select
  to authenticated
  using ((select auth.uid()) = sender_id or (select auth.uid()) = recipient_id);

-- Send as yourself, and only:
--   a) to the listing's seller (a buyer starts or continues a chat), or
--   b) as the seller, to someone who already messaged you about that listing (a reply).
create policy "People can message a seller, and sellers can reply"
  on public.messages for insert
  to authenticated
  with check (
    (select auth.uid()) = sender_id
    and (
      exists (
        select 1 from public.listings l
        where l.id = listing_id and l.seller_id = recipient_id
      )
      or (
        exists (
          select 1 from public.listings l
          where l.id = listing_id and l.seller_id = (select auth.uid())
        )
        and exists (
          select 1 from public.messages m
          where m.listing_id = messages.listing_id
            and m.sender_id = messages.recipient_id
            and m.recipient_id = (select auth.uid())
        )
      )
    )
  );

-- Only the recipient can mark a message read (the column grant limits it to read_at).
create policy "Recipients can mark messages read"
  on public.messages for update
  to authenticated
  using ((select auth.uid()) = recipient_id)
  with check ((select auth.uid()) = recipient_id);

-- Live updates for the chat (Realtime applies the select policy above).
alter publication supabase_realtime add table public.messages;
