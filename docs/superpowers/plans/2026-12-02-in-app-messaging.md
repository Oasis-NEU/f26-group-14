# In-app Messaging Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Buyers and sellers chat inside HuskyExchange, on a `/messages` page and in a mini chat dock in the bottom-right corner of every page, replacing the `mailto:` buttons and closing DATA-14.

**Architecture:** One `public.messages` table protected by RLS and column grants, with Realtime for live inserts. `src/lib/messages.js` holds every Supabase call. A `MessagesProvider` loads your messages once, keeps the single Realtime subscription, and feeds the dock, the page, and the nav badge. The dock and the page share two presentational components (conversation list and thread).

**Tech Stack:** React 19, React Router 7, supabase-js (Postgres RLS and Realtime `postgres_changes`), Vitest with Testing Library and `createSupabaseMock()`.

**Spec:** [docs/adr/0011-in-app-messaging.md](../../adr/0011-in-app-messaging.md)

## Global Constraints

- Message `body`: trimmed length **1..1000** (`MAX_MESSAGE_LENGTH = 1000`), enforced in the database and in the UI.
- A conversation is **one listing plus the other person**. The key is `` `${listingId}:${otherUserId}` `` (`conversationKey`).
- Send rules: you're the sender; you never message yourself; a buyer can message only the listing's seller; a seller can reply only to someone who already messaged them about that listing.
- Only the recipient may update a message, and only `read_at`. Nobody deletes messages; they go away by cascade when the listing or profile is deleted.
- Guests (`anon`) get no access to `messages`.
- After DATA-14, signed-in users can't select `listings.seller_email`. Every `listings` query lists its columns.
- Never call the real Supabase in tests (CLAUDE.md). Load data in `useEffect` with the `ignore` flag, and call `setState` only after an `await`.
- Migrations: a new timestamped file in `supabase/migrations/`, applied through the Supabase MCP, then run the security advisors. Never edit an applied migration.
- Commits: short and imperative, prefixed with the task ID. No Claude co-author line.

## Review Focus

1. **A message of only spaces or newlines** shouldn't send. The send button stays disabled, and the database check rejects it too. *(Task 2 and Task 4 tests)*
2. **The seller opens their own listing:** no "Message seller" or "Make an offer" buttons. *(Task 7 test)*
3. **A guest clicks "Message seller":** they go to `/signin` and come back to the listing after signing in. *(Task 7 test)*
4. **Realtime isn't available** (`npm run demo`, a flaky network, or a failed subscribe): chat still works. Sending adds the message right away, and the page loads normally. *(Task 3 test)*
5. **A conversation whose listing was deleted, or a new chat with no messages yet:** the list shows "Listing removed" rather than crashing, and a new chat opened from a listing shows the listing title with an empty thread. *(Task 3 and Task 4 tests)*

---

### Task 1: `messages` table, RLS, grants, Realtime (MSG-02)

**Files:**
- Create: `supabase/migrations/20261202190000_messages.sql`

**Interfaces:**
- Produces: the table `public.messages(id bigint identity pk, listing_id bigint → listings on delete cascade, sender_id uuid default auth.uid() → profiles on delete cascade, recipient_id uuid → profiles on delete cascade, body text, created_at timestamptz default now(), read_at timestamptz null)`, which is in the `supabase_realtime` publication.

- [ ] **Step 1: Write the migration**
  - Checks: `char_length(btrim(body)) between 1 and 1000` and `sender_id <> recipient_id`.
  - Indexes: `(recipient_id, created_at desc)`, `(sender_id, created_at desc)`, `(listing_id)`.
  - `enable row level security`.
  - Grants: `revoke all on public.messages from anon, authenticated`, then `grant select on public.messages to authenticated`, `grant insert (listing_id, recipient_id, body) on public.messages to authenticated`, and `grant update (read_at) on public.messages to authenticated`.
  - Policies (all `to authenticated`, using `(select auth.uid())`):
    - **select:** `sender_id = uid or recipient_id = uid`
    - **insert** (`with check`): `sender_id = uid` and one of:
      - `exists (select 1 from listings l where l.id = listing_id and l.seller_id = recipient_id)`, or
      - `exists (select 1 from listings l where l.id = listing_id and l.seller_id = uid) and exists (select 1 from messages m where m.listing_id = messages.listing_id and m.sender_id = recipient_id and m.recipient_id = uid)`
    - **update:** `using (recipient_id = uid) with check (recipient_id = uid)`
  - `alter publication supabase_realtime add table public.messages`.
- [ ] **Step 2: Apply it** with the MCP `apply_migration` (name `messages`).
- [ ] **Step 3: Verify the rules live**, in transactions that end in `rollback`, using `set local role authenticated` and `request.jwt.claims` for real profile ids (seller S owns listing L; buyer B; outsider O):
  - B → S about L: insert succeeds.
  - B → O about L: rejected.
  - S → O about L, when O never messaged: rejected.
  - S → B about L, after B's message: succeeds.
  - B → B: rejected.
  - Body `'   '`: rejected.
  - O: `select count(*)` returns 0.
  - B updating `body`: permission denied.
  - B updating `read_at` on S's reply: succeeds.
  - anon: `select`: permission denied.
- [ ] **Step 4: Run security and performance advisors.** Expected: no new warnings for `messages` (only the existing leaked-password warning).
- [ ] **Step 5: Commit** `MSG-02: Add messages table with RLS, grants, and Realtime`

### Task 2: Data helpers `src/lib/messages.js` and `src/lib/conversations.js` (MSG-02)

**Files:**
- Create: `src/lib/conversations.js` and `src/lib/conversations.test.js` (port from `origin/ui-canva-restyle`, unchanged)
- Create: `src/lib/messages.js`, `src/lib/messages.test.js`
- Modify: `src/test/supabaseMock.js`: add the chain methods `or`, `is`, `neq`; add `channel` (returns `{ on: vi.fn(() => channelObj), subscribe: vi.fn(() => channelObj) }`) and `removeChannel: vi.fn()`.

**Interfaces:**
- Produces:
  - `MAX_MESSAGE_LENGTH = 1000`
  - `MESSAGE_COLUMNS = 'id, listing_id, sender_id, recipient_id, body, created_at, read_at'`
  - `fetchMyMessages(myId) → Promise<{ data: Message[], error }>`: `.or(sender_id.eq.<myId>,recipient_id.eq.<myId>)`, oldest first
  - `sendMessage({ listingId, recipientId, body }) → Promise<{ data: Message|null, error }>`: trims the body. Returns `{ data: null, error: { message } }` without calling Supabase when the trimmed body is empty or longer than 1000. Otherwise inserts and `.select(MESSAGE_COLUMNS).single()`.
  - `markConversationRead({ listingId, otherUserId, myId }) → Promise<{ error }>`: updates `read_at = now ISO` where `listing_id`, `sender_id = otherUserId`, `recipient_id = myId`, and `read_at is null`
  - `fetchConversationDetails(listingIds, personIds) → Promise<{ listings: Record<id, {id,title,photo_url,price,seller_id}>, people: Record<id, {id,first_name,last_name,avatar_url}> }>`: skips a query when its id list is empty
  - `subscribeToMyMessages(myId, onInsertOrUpdate) → () => void`: one channel `messages:<myId>` with `postgres_changes` on `INSERT` and `UPDATE` for `public.messages`; it returns a function that calls `removeChannel`
  - `groupConversations(messages, myId)` and `conversationKey(listingId, otherUserId)`, as in Zane's file

- [ ] **Step 1: Port `conversations.js` and its test**, then run `npx vitest run src/lib/conversations.test.js`. Expected: 5 pass.
- [ ] **Step 2: Write failing tests in `messages.test.js`:**
  - `fetchMyMessages` calls `from('messages')`, `select(MESSAGE_COLUMNS)`, `or('sender_id.eq.u1,recipient_id.eq.u1')`, and `order('created_at', { ascending: true })`
  - `sendMessage` trims `'  hi  '` → `insert({ listing_id: 5, recipient_id: 's1', body: 'hi' })`
  - `sendMessage` with `'   '` returns an error and never calls `from`
  - `sendMessage` with 1001 characters returns an error and never calls `from`
  - `markConversationRead` calls `update` with an object whose `read_at` is a string, plus `eq('listing_id', 5)`, `eq('sender_id','o1')`, `eq('recipient_id','u1')`, and `is('read_at', null)`
  - `fetchConversationDetails([], [])` makes no queries and returns `{ listings: {}, people: {} }`
  - `subscribeToMyMessages` calls `channel('messages:u1')`, and the returned function calls `removeChannel`
- [ ] **Step 3: Run** `npx vitest run src/lib/messages.test.js`. Expected: FAIL (the module is missing).
- [ ] **Step 4: Implement** `messages.js` and extend the mock.
- [ ] **Step 5: Run** `npm test`. Expected: everything passes.
- [ ] **Step 6: Commit** `MSG-02: Add messaging data helpers`

### Task 3: `MessagesProvider` and `useMessages()` (MSG-04, MSG-05)

**Files:**
- Create: `src/lib/messagesContext.jsx`, `src/lib/messagesContext.test.jsx`
- Modify: `src/main.jsx` (wrap `<App />` in `<MessagesProvider>` inside `<AuthProvider>`)

**Interfaces:**
- Consumes: Task 2 helpers; `useSession()` from `src/lib/auth.jsx`.
- Produces: `useMessages()` returns:
  - `conversations`: `[{ key, listingId, otherUserId, messages, lastMessage|null, listing|null, otherUser|null, unread: number }]`, newest first. A pending new chat (opened with `openChat` and no messages yet) is included with `messages: []` and `lastMessage: null`.
  - `unreadCount: number` (the sum of `unread`)
  - `loading`, `error`
  - `send(listingId, recipientId, body) → Promise<{ error }>`: adds the returned row to state immediately
  - `markRead(conversation) → Promise<void>`: sets `read_at` locally for that conversation's unread messages, then calls `markConversationRead`
  - `openChat(listingId, otherUserId, { draft } = {}) → void`: opens the dock on that conversation (`dockOpen = true`, `activeKey` set), stores `draft` (or `''`), and makes sure its listing and person details are loaded
  - `dockOpen`, `setDockOpen(bool)`, `activeKey`, `setActiveKey(key|null)`, `draft` (the dock passes it to `ConversationThread` as `initialDraft`)
  - Also export `MessagesContext` for tests.
- With no session, the provider makes no Supabase calls and returns empty values.
- Realtime: on an insert or update where you're the sender or the recipient, merge it by `id` and fetch details for new ids. If subscribing throws, keep working without live updates.

- [ ] **Step 1: Write failing tests** (render the provider inside `TestSessionProvider` with a probe component that prints values, and mock `../lib/messages`):
  - Signed out: `fetchMyMessages` isn't called and `unreadCount` is 0.
  - Loads 3 messages (2 unread to me in one conversation): `conversations.length` is 1, `unreadCount` is 2, and `otherUser.first_name` comes from `fetchConversationDetails`.
  - `send()` adds the row so the conversation shows 4 messages without refetching.
  - `markRead()` brings `unreadCount` to 0 and calls `markConversationRead` with `{ listingId, otherUserId, myId }`.
  - `openChat(9, 's2')` with no messages: `dockOpen` is true, `activeKey` is `'9:s2'`, and a conversation with key `'9:s2'` and an empty `messages` list exists.
  - When `subscribeToMyMessages` throws, the provider still loads messages.
  - A message whose listing isn't returned by the details call gives a conversation with `listing === null`.
  - Unmounting calls the unsubscribe function.
- [ ] **Step 2: Run** `npx vitest run src/lib/messagesContext.test.jsx`. Expected: FAIL.
- [ ] **Step 3: Implement** the provider and wire it into `main.jsx`.
- [ ] **Step 4: Run** `npm test`. Expected: everything passes.
- [ ] **Step 5: Commit** `MSG-05: Add MessagesProvider with one Realtime subscription`

### Task 4: Shared chat UI: `ConversationList` and `ConversationThread` (MSG-04)

**Files:**
- Create: `src/components/messages/ConversationList.jsx`, `ConversationThread.jsx`, `ConversationList.test.jsx`, `ConversationThread.test.jsx`
- Modify: `src/App.css` (a `.chat-*` block, using the existing glass and blue tokens)

**Interfaces:**
- Consumes: the conversation objects from Task 3; `Avatar` and `Button` from `src/components/ui/`; `MAX_MESSAGE_LENGTH`.
- Produces:
  - `<ConversationList conversations activeKey onSelect(key) compact? />`: each row shows the other person's avatar and first name, the listing title (or "Listing removed"), a last-message preview (or "New conversation"), and an unread badge when `unread > 0`. Empty list: "No messages yet. Find something you like and message the seller."
  - `<ConversationThread conversation myId onSend(body) → Promise<{error}> onBack? initialDraft? />`: a header with the listing title (a link to `/listing/:id`) and the other person's name; messages oldest first, mine right-aligned with the `chat-bubble--mine` class; a textarea with `maxLength=1000` and a counter `n/1000`; Send is disabled while the trimmed text is empty or a send is in flight; Enter sends and Shift+Enter adds a new line; it clears on success and shows the error text on failure; it scrolls to the newest message.

- [ ] **Step 1: Write failing tests:**
  - The list shows a name, a title, a preview, and an unread badge "2"; clicking a row calls `onSelect('5:o1')`; a null listing shows "Listing removed"; an empty list shows the empty text.
  - The thread renders mine and theirs with the right classes; Send is disabled for `'   '`; typing "hi" and clicking Send calls `onSend('hi')` and clears the box; when `onSend` resolves `{ error: { message: 'nope' } }`, "nope" shows and the text stays; Enter sends, Shift+Enter doesn't; `initialDraft` fills the box.
- [ ] **Step 2: Run** both test files. Expected: FAIL.
- [ ] **Step 3: Implement** the components and the CSS.
- [ ] **Step 4: Run** `npm test`. Expected: everything passes.
- [ ] **Step 5: Commit** `MSG-04: Add shared conversation list and thread components`

### Task 5: Mini chat dock on every page (MSG-04)

**Files:**
- Create: `src/components/messages/ChatDock.jsx`, `ChatDock.test.jsx`
- Modify: `src/App.jsx` (render `<ChatDock />` after `<Routes>`), `src/App.css`

**Interfaces:**
- Consumes: `useMessages()`, `useSession()`, `useLocation()`, and the Task 4 components.
- Produces: a fixed bottom-right button labelled "Messages" with a badge for `unreadCount`. When open, it shows a roughly 360×480 panel (full width under 480px) with:
  - **the list view**: a `compact` `ConversationList` plus an "Open full page" link to `/messages`
  - **the thread view**: `ConversationThread` with `onBack` returning to the list

  Opening a thread calls `markRead`. Escape and the close button collapse it. It renders nothing for guests or on `/messages`.

- [ ] **Step 1: Write failing tests** (render with `MessagesContext.Provider` and fixed values plus `TestSessionProvider`, inside `MemoryRouter`):
  - A guest sees no dock.
  - On `/messages`, there's no dock.
  - A signed-in user sees a "Messages" button with badge "3".
  - Clicking it calls `setDockOpen(true)`.
  - With `dockOpen` and no `activeKey`, the list shows; clicking a row calls `setActiveKey`.
  - With `activeKey`, the thread shows and `markRead` was called; Back calls `setActiveKey(null)`.
  - Escape calls `setDockOpen(false)`.
- [ ] **Step 2: Run** `npx vitest run src/components/messages/ChatDock.test.jsx`. Expected: FAIL.
- [ ] **Step 3: Implement** the dock and mount it in `App.jsx`.
- [ ] **Step 4: Run** `npm test`. Expected: everything passes (`App.test.jsx` included).
- [ ] **Step 5: Commit** `MSG-04: Add mini chat dock to every page`

### Task 6: `/messages` page (MSG-04)

**Files:**
- Create: `src/pages/messages.jsx`, `src/pages/messages.test.jsx`
- Modify: `src/App.jsx` (`<Route path="/messages" element={<RequireAuth><Messages /></RequireAuth>} />`)

**Interfaces:**
- Consumes: `useMessages()`, the Task 4 components, `TopNav`, `PageShell`.
- Produces: a two-column layout (the list on the left, the thread on the right; on mobile, one at a time). It reads `?listing=&to=` once and calls `openChat` on them, so old links still work, and `?offer=1` pre-fills the offer text. Opening a thread calls `markRead`.

- [ ] **Step 1: Write failing tests:**
  - It renders the conversations.
  - Selecting one shows its thread and calls `markRead`.
  - `/messages?listing=9&to=s2` calls `openChat(9, 's2')` once.
  - With no conversations, it shows the empty text.
- [ ] **Step 2: Run** the test. Expected: FAIL.
- [ ] **Step 3: Implement** the page and add the route.
- [ ] **Step 4: Run** `npm test`. Expected: everything passes.
- [ ] **Step 5: Commit** `MSG-04: Add the Messages page`

### Task 7: Listing buttons, nav link, DATA-14 (MSG-03, DATA-14)

**Files:**
- Modify: `src/pages/listing.jsx` (and its test, if there is one, or create `src/pages/listing.test.jsx`), `src/components/ui/TopNav.jsx`, `src/components/ui/ProfileMenu.jsx`
- Create: `supabase/migrations/20261202191000_data_14_hide_seller_email.sql`

**Interfaces:**
- Consumes: `useMessages().openChat` and `useMessages().unreadCount`.
- Produces:
  - **The listing page**, for a signed-in non-owner: "Message seller" (`openChat(listing.id, listing.seller.id)`) and "Make an offer" (`openChat(listing.id, listing.seller.id, { draft: 'Hi! Would you take $<price> for "<title>"?' })`).
  - A guest sees the same buttons, which navigate to `/signin` with `state.from` set to the listing path.
  - The owner sees neither.
  - `MEMBER_COLUMNS` no longer includes `seller_email`, and the `mailto` code is removed.
  - **TopNav** gets a "Messages" link when signed in, with the unread badge. **ProfileMenu** gets a "Messages" item.
  - **The migration:** `revoke select on public.listings from authenticated;` then `grant select (<every listings column except seller_email>) on public.listings to authenticated;`

- [ ] **Step 1: Write failing tests:**
  - A non-owner clicking "Message seller" calls `openChat(7, 's1')`.
  - The owner sees no button.
  - A guest's click navigates to `/signin`.
  - The page's select string doesn't contain `seller_email`.
  - TopNav shows a badge "2" for a signed-in user with 2 unread.
- [ ] **Step 2: Run** them. Expected: FAIL.
- [ ] **Step 3: Implement** the UI changes.
- [ ] **Step 4: Apply the migration** with the MCP. Verify: as `authenticated`, `select seller_email from listings limit 1` gives 42501, and `select id, title, seller_id from listings limit 1` works. Re-check that `ListingForm` insert/update `.select('id')` still works (insert as `authenticated` in a rolled-back transaction). Run the advisors.
- [ ] **Step 5: Run** `npm test`, `npm run lint`, `npm run build`. Expected: all pass.
- [ ] **Step 6: Commit** `MSG-03, DATA-14: Message seller from listings and hide seller emails`

### Task 8: Demo mode, browser check, docs

**Files:**
- Modify: `scripts/demo.js` (add `read_at: null` to the seed messages; handle `PATCH /rest/v1/messages` by applying the body to the filtered rows; on `POST`, use the request's `listing_id`, `recipient_id`, and `body`)
- Modify: `docs/PROJECT_PLAN.md` (MSG-01..05 and DATA-14 → `🚧 (msg-01-messaging)`; reword MSG-02 and MSG-04 to match ADR-0011), `docs/workstreams/sanket.md` (a dated entry), `CLAUDE.md` (add `/messages` to the login-required routes; add `src/components/messages/` and `messagesContext` to Layout; add the gotcha that every signed-in `listings` query must list columns), `docs/workflow/testing.md` (MSG rows to match these tests)

- [ ] **Step 1: Update `demo.js`** and run `npm run demo`. In a browser at 390px and 1280px (Playwright), sign in, open the dock, read a conversation (the badge drops), reply, open `/messages`, and open a listing you don't own → "Message seller" opens the dock on that conversation. Take screenshots.
- [ ] **Step 2: Live check against the real project** with `npm run dev` and two test accounts (or the RLS checks from Task 1 if only one is signed in): send a message from B, and confirm it appears for S without a refresh (Realtime).
- [ ] **Step 3: Update the docs** listed above.
- [ ] **Step 4: Run** `npm test`, `npm run lint`, `npm run build`. Expected: all pass.
- [ ] **Step 5: Commit** `MSG-04: Demo-mode messaging, docs, and plan updates`, push the branch, then **ask Sanket before opening the PR** (title `MSG-01..05, DATA-14: In-app messaging with a mini chat dock`, base `main`, reviewer Zane).
