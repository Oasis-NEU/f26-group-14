# 0011. Use one `messages` table with RLS and Realtime for in-app chat

- **Status:** Proposed
- **Date:** 2026-12-02
- **Owner:** Sanket
- **Related tasks:** MSG-01..06, DATA-14 (and later MAIL-05)

## Context

Buyers contact sellers through `mailto:` links ("Email seller", "Make an offer"). That leaves the app, depends on the buyer's mail app, and needs every signed-in user to be able to read `seller_email`, which is DATA-14 (anyone signed in can read every seller's email through the API). Demo day is 2026-12-06, so the design has to be small enough to build, test, and check against the live database in a couple of days.

Zane's PR #10 already has a Messages page (`src/pages/messages.jsx`) and a tested `groupConversations()` helper. They were built for a flat `messages` table that was never created, so #40 left them out.

## Options considered

1. **One `messages` table**, where a conversation is "one listing + the other person." Pros: one table and a few policies; Zane's page and helper already fit it. Cons: listing your conversations means grouping messages in the browser (fine at our size); per-conversation settings (mute, report) would need a second table later.
2. **`conversations` + `messages` tables** (the original MSG-02 wording). Pros: a natural home for unread counts, muting, and reports. Cons: twice the tables and policies, the insert flow has to create the conversation first, and Zane's page would need rewriting. Too much for the time left.
3. **A third-party chat service** (Stream, Sendbird, ...). Pros: features for free. Cons: another account, another key, user data leaves Supabase, and it doesn't fit ADR-0002.

## Decision

**Option 1.**

**Table** `public.messages`:

| Column | Type | Notes |
|---|---|---|
| `id` | `bigint` identity | primary key |
| `listing_id` | `bigint` | references `listings(id)` **on delete cascade** |
| `sender_id` | `uuid` | default `auth.uid()`, references `profiles(id)` on delete cascade |
| `recipient_id` | `uuid` | references `profiles(id)` on delete cascade |
| `body` | `text` | trimmed length 1..1000 |
| `created_at` | `timestamptz` | default `now()` |
| `read_at` | `timestamptz` | null until the recipient opens it |

A check stops `sender_id = recipient_id`. Indexes: `(recipient_id, created_at desc)`, `(sender_id, created_at desc)`, and `(listing_id)`.

**Who can do what** (RLS on, `authenticated` only; guests get nothing):

- **Read:** only messages where you're the sender or the recipient.
- **Send:** `sender_id` must be you, and one of these must hold:
  - you're messaging the listing's **seller** about that listing (a buyer starts or continues a chat), or
  - you're the **seller**, and the recipient has already messaged you about that listing (the seller replies). This stops sellers or anyone else from messaging random users.
- **Update:** only the recipient, and only the `read_at` column (column-level `grant update (read_at)`). Nobody can edit a message's text.
- **Delete:** nobody, for now. Messages go away when the listing or the account is deleted (cascade).

Column grants: `authenticated` gets `select` and `insert (listing_id, recipient_id, body)`, so `sender_id` and `created_at` always come from their defaults and can't be faked.

**Live updates:** add `messages` to the `supabase_realtime` publication. The Messages page subscribes to inserts and refreshes. Realtime applies the same select policy, so you only receive your own messages.

**App:**

- On the listing page, "Message seller" and "Make an offer" go to `/messages?listing=<id>&to=<seller id>` (signed-out users go to sign in first). "Make an offer" pre-fills a message. You can't message your own listing.
- `/messages` (inside `RequireAuth`): Zane's page from #10. Conversations are on the left with the newest first and an unread dot; the open conversation is on the right with a send box.
- **Mini chat dock** (added 2026-12-02 at Sanket's request): a floating chat button in the bottom-right corner of every page for signed-in users, with the unread count. It opens a small panel that lists your conversations; pick one to read it and reply right there, then go back to the list. It also has an "Open full page" link. So people can keep browsing while they wait for replies. "Message seller" and "Make an offer" open the dock on that conversation instead of leaving the listing page; `/messages` still works for a full-screen view. The dock hides itself on `/messages`.
- The nav and profile menu show "Messages" with an unread count.
- Data access goes through `src/lib/messages.js` (`fetchMyMessages`, `sendMessage`, `markConversationRead`, `subscribeToMyMessages`), so the page doesn't write raw queries and tests can mock one module.
- **One shared source of messages:** a `MessagesProvider` (`src/lib/messagesContext.jsx`, mounted in `App.jsx` inside `AuthProvider`) loads your messages once, holds the single Realtime subscription, and exposes `{ conversations, unreadCount, send, markRead, openChat(listingId, userId) }`. The dock, the Messages page, and the nav badge all read from it, so they stay in sync and there's only one live connection per tab.

**DATA-14, in the same change:** the listing page stops selecting `seller_email`. Then `authenticated` loses select on `listings.seller_email`, through column grants that mirror `anon`'s plus the columns signed-in users need.

## Consequences

- Buyers and sellers talk without leaving the app, and seller emails stop being readable by every signed-in user (DATA-14 closed).
- Listing your conversations means loading all your messages and grouping them in the browser. That's fine for a demo and for hundreds of messages. If it gets slow, add a view or the conversations table from option 2.
- **Follow-ups:** MAIL-05 ("you have a new message" email; it needs the Resend domain), MSG-06's "report a conversation" (with SEC-07), and per-message deletion. The plan entries for MSG-02 ("conversations and messages tables") and MSG-04 are updated to match this ADR.
- Any new query on `listings` for signed-in users must list its columns (like guests already must). `select('*')` will fail once the column grants land.
