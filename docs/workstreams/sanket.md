# Sanket — Workstream log

- **Owns:** Supabase schema, migrations, RLS, storage, Feed, listing detail, profiles, **messaging**, server-side email-domain hook, reports, test runner
- **Claude subagent:** [`feed-and-data`](../../.claude/agents/feed-and-data.md). Start a session with *"Use the `feed-and-data` agent to pick up my next task."*
- **Stack connection:** **Supabase**: run `/mcp` and sign in to supabase
- **ADRs owned:** [0006 Data model & RLS](../adr/0006-data-model-and-rls.md), [0010 Campuses & option lists in code](../adr/0010-campuses-and-option-lists-in-code.md); messaging (0011) is next
- **Tasks:** see your section in [PROJECT_PLAN.md](../PROJECT_PLAN.md)

## Current focus

_Next up: **DATA-06** seed data for the demo, and a live two-account Realtime test of messaging. Demo day is **Dec 6**. Email (MAIL-02/03) waits on buying `huskyexchange.app`._

## Open questions / blockers

- **Email delivery:** new users can't receive sign-up codes until Resend's `mail.huskyexchange.app` verifies (MAIL-02 → MAIL-03 with Zane and Adel). Meanwhile, use auto-confirmed test users.
- **DATA-12:** does the team still want retail price, move-out dates, and payment handles? They block SET-02/03/04, SELL-05, and MAIL-06.
- **"Leaked password protection"** is the last security-advisor warning (AUTH-08, Adel). It may need a paid Supabase plan.

## Log

Newest entry first, one per working session or PR. Your Claude writes these and you skim and correct them. Use this format:

```
### 2026-11-01 — Folders reorganized; security audit tasks (written by Ryan's Claude)

- **Did:** Moved `supabase/*.sql` into `supabase/migrations/`, with timestamps from the commit that added each file. Moved the components into `src/components/{ui,auth,listings}/`. Only import paths changed. Added `supabase/README.md`.
- **Decisions:** none. The move is the file half of DATA-02.
- **Next / blocked on:**
  - **Before any `supabase db push`, run the `migration repair` command in [supabase/README.md](../../supabase/README.md).** Otherwise the CLI will try to re-run the hand-applied SQL.
  - Five new tasks from the audit of #6: DATA-14 (signed-in users can read every seller's email), DATA-15 (sellers can set `created_at`), DATA-16 (URL columns accept anything), DATA-17 (no storage SELECT policy), AUTH-09 (email change skips the domain check). Zane reviews them under SEC-04.

### YYYY-MM-DD — Short title (TASK-IDs)
- **Did:** what changed, in a sentence or two
- **Files:** key files touched
- **Verified:** lint / build / screenshots / advisors / test email (what you actually ran)
- **Decisions:** ADR link, or "none"
- **Next / blocked on:** ...
```

### 2026-12-04 — Merged Austin's Red Glass design into main (DS-03, MOTION, MSG-04)

- **Did:** Austin's red design (pushed 2026-12-04 to `ds-03-profile-menu-sell-restyle`) was 63 commits behind `main` and would have removed messaging and brought back seller emails. His first commit was already in `main` (#41), so I cherry-picked only his two new ones onto `ds-03-red-glass-motion`. Austin stays the author. I resolved 10 conflicts in favor of everything `main` gained since he branched: `useSession()`, messaging, Terms, the DATA-17 photo cleanup, SET-02..05, and `signOutAndGoHome()`. Messaging was still blue, so I recolored it. On phones the nav cut off Orders, Sell, Messages and the avatar, so the links now get their own row that scrolls sideways.
- **Files:** Austin's commit (theme, `motion.css`, `Select`, `LoadingScreen`, huskies, `useAsyncAction`, ...); `src/App.css` (messaging colors, phone nav); tests: `src/test/pickOption.js` (new), `Select.test.jsx` and `useAsyncAction.test.jsx` (new), plus updates to the signup, settings, ListingForm and RequireAuth tests; `messagesContext.test.jsx` (flaky-test fix); ADR-0013
- **Verified:** lint, build, 264/264 tests run the way CI runs them (no `.env`), 12 full runs in a row with no failures. I broke the double-click guard and Select's pick on purpose, and the new tests failed (5 of 9), then I restored the code. Demo mode in Brave at 1280px and 390px: loading doors, guest and member Home, Feed with filters, listing page, Message seller with a sent message, `/messages`, Sell with the campus Select open, Settings, My listings, the profile menu. No console errors except demo mode's missing Realtime socket, and no sideways scroll on a phone.
- **Decisions:** [ADR-0013](../adr/0013-red-glass-theme-and-loading-screen.md) (Proposed), the Red Glass palette and boot loading screen.
- **Found and fixed:** a flaky test, not caused by Austin's work. `messagesContext.test.jsx` failed about 1 run in 8, because its probe updated in a `useEffect` that lags the page. It now uses `useLayoutEffect`.
- **Review findings, fixed with a failing test first:** a fresh review agent found two problems.
  1. With page cross-fades on, signing in from a members-only redirect landed on Home instead of the page you wanted. `returnTo` now reads from the page `<Routes>` shows. Checked in Brave: open `/sell`, sign in, end up on `/sell`.
  2. Picking the campus that was already chosen cleared the meetup spot. `Select` now acts like a native select.

  266/266 tests pass, 6 runs in a row.
- **Next / blocked on:** PR for this branch (waiting on Sanket's OK). Austin should check it matches his branch. Then the two-account Realtime test and DATA-06 seed data.

### 2026-12-04 — Greeting uses the profile name; nav picture fills its circle (HOME-02)

- **Did:** The Home "Hello" pill read the first name from the sign-in metadata, which only sign-up writes. Settings saves names to `profiles`, so dashboard-made accounts (1 of the 4 live) saw the start of their email, and renamed users would see their old name. Home now gets `first_name` from the profile it already loads, and uses the email only as a last resort after the profile loads. Separately, the top-right profile picture sat inside a `<button>` with the browser's default 6px side padding, so the photo was squeezed to 24×34 inside the 36px circle. Added `padding: 0`.
- **Files:** `src/pages/home.jsx`, `src/pages/home.test.jsx`, `src/App.css`
- **Verified:** 2 new Home tests failed first, then passed. 255/255 tests, lint and build pass. Measured in a real browser (demo mode): the photo was 24×34 with white bands before, 36×36 filling the circle after.
- **Decisions:** none.
- **Next / blocked on:** two-account Realtime test; DATA-06 seed data.

### 2026-12-03 — Messaging merged and live; seller emails hidden again (MSG-01..05, DATA-14, #51, #52)

- **Did:** Opened #51 (plan ticks) and #52 (messaging). CI failed on #52: four new test files loaded the real Supabase client, which throws in CI because CI has no `.env`. Added the standard `createSupabaseMock()` mock to them. Merged both after CI went green; Sanket asked to merge without waiting for review. Ticked MSG-01..05 and DATA-14.
- **Files:** `ChatDock.test.jsx`, `ConversationThread.test.jsx`, `TopNav.test.jsx`, `messagesContext.test.jsx`, `docs/PROJECT_PLAN.md`
- **Verified:** `npm test` 253/253 both with `.env` and with the Supabase keys blanked (how CI runs). Lint and build pass. CI and Deploy green on `main`. The live bundle has the chat dock and no `seller_email` select or `mailto:`. `has_column_privilege('authenticated', 'public.listings', 'seller_email', 'select')` is false.
- **Decisions:** none.
- **Next / blocked on:**
  - **Incident, part two:** the `seller_email` revoke ran while production still asked for the column, so signed-in users couldn't open listing pages until #52 deployed. **Lesson: check the Deploy run on `main` before revoking a grant the old code uses.**
  - Two-account Realtime test on the live site. DATA-06 seed data (waiting on Sanket).
  - #52 got no review. Zane can still look at the insert policy and the `private.has_messaged_me` helper after the fact.

### 2026-12-02 — New profile and listing columns, ready for review (DATA-12) (written by Adel's Claude)

- **Did:** Added one migration, not applied to any database yet. `profiles` gets `move_out_date`, `venmo_handle`, `zelle_contact`, `payment_link_url`, `notify_new_messages`, and `notify_reminders`. `listings` gets `retail_price`, `available_from`, and `gone_by`. Each column has its check (Venmo format, `https://` link, length caps, retail price ≥ 0, gone-by not before available-from). Guests get none of the new profile columns but can read the three listing columns. Signed-in users may update the new profile columns on their own row. Added the first pgTAP file.
- **Files:** `supabase/migrations/20261202120000_data_12_profile_columns.sql`, `supabase/tests/data_12_profile_columns.test.sql`, `supabase/README.md`, `docs/adr/0006-data-model-and-rls.md`
- **Verified:** no Docker here, so `supabase test db` couldn't run. Instead, all 8 migrations and the pgTAP file ran in PGlite (Postgres 17 in WASM, with the pgTAP extension) on top of a stub of Supabase's roles and the `auth` and `storage` schemas: 41/41 pass. Without the migration, the file errors out. With the owner update grant removed, 6 tests fail. With `venmo_handle` granted to anon, 1 test fails. Advisors not run (nothing applied).
- **Decisions:** owner-only read of `move_out_date` and the notification flags isn't possible with column grants (they're per role, not per row), so signed-in users can read them. The reasoning is in ADR-0006. Sanket decides whether to move the flags into an owner-only table.
- **Next / blocked on:** Sanket reviews it and applies it with `supabase db push` after the DATA-02 repair (steps in `supabase/README.md`), then runs the advisors. Zane reviews the grants (SEC-04). SET-02/03/04 (Adel) is stacked on this branch and must not deploy before the migration is live.

### 2026-12-02 — In-app messaging with a mini chat dock; seller emails hidden (MSG-01..05, DATA-14)

- **Did:**
  - [ADR-0011](../adr/0011-in-app-messaging.md) and an implementation plan (`docs/superpowers/plans/2026-12-02-in-app-messaging.md`).
  - `messages` table live: RLS (only the two people can read; you can't send as someone else, to yourself, or a blank message; a seller can reply only to someone who messaged them; only the recipient sets `read_at`), column grants, Realtime.
  - `src/lib/messages.js` (all queries), a `MessagesProvider` with one Realtime subscription, shared `ConversationList` and `ConversationThread`, a **mini chat dock** in the bottom-right of every page, and a `/messages` page (built from Zane's layout in #10).
  - The listing page's "Message seller" and "Make an offer" open the dock (the offer has a ready-made draft). The nav and profile menu have "Messages" with an unread count.
  - **DATA-14:** the listing page no longer loads `seller_email`, and `authenticated` lost SELECT on that column (column grants like `anon`'s).
  - `npm run demo` supports reading and replying to messages.
- **Files:** `supabase/migrations/20261203013906_messages.sql`, `20261203015216_data_14_hide_seller_email.sql`, `20261203020000_messages_reply_policy_fix.sql`; `src/lib/messages.js`, `messagesContext.jsx`, `conversations.js`; `src/components/messages/*`; `src/pages/messages.jsx`, `listing.jsx`; `TopNav.jsx`, `ProfileMenu.jsx`, `App.jsx`, `main.jsx`, `App.css`; `scripts/demo.js`
- **Verified:**
  - Every new test failed first. `npm test`, `npm run lint`, and `npm run build` pass.
  - Live RLS checks in rolled-back transactions: all 12 "should be blocked" cases are blocked. The first send policy hit Postgres's "infinite recursion" on replies, so a fix migration adds `private.has_messaged_me()`.
  - DATA-14 live: `seller_email` is denied to signed-in users; browsing, creating, and editing a listing still work.
  - Security advisors: only the known leaked-password warning.
  - Browser (Brave via Playwright, `npm run demo`, 1280px and 390px): the badge, dock list → thread → reply, "Make an offer" draft, `/messages`, no dock on `/messages`, no horizontal scroll on mobile. Only console error: the demo has no Realtime server (chat still works).
- **Final review** (a fresh reviewer read the whole branch): the RLS held up. Fixed, each test-first:
  - The database now rejects whitespace-only and padded messages (`20261203020447_messages_body_check.sql`).
  - The "Make an offer" draft no longer leaks into other chats or to the next account.
  - A failed lookup no longer shows "Listing removed" with Send disabled; it retries instead.
  - The app catches up after a Realtime drop, when the dock or page opens, and when you return to the tab.
  - Added pgTAP tests (`supabase/tests/messages_rls.test.sql`). They haven't been run locally (no Docker), but the same checks passed live.
- **Incident:** applying DATA-14 before this branch merged broke listing pages for signed-in users on production (`main` still selected `seller_email`). Sanket re-granted `select (seller_email)` to `authenticated` in the SQL editor. **After this branch is deployed, revoke it again:** `revoke select (seller_email) on public.listings from authenticated;`. Lesson: grant or revoke changes go live only after the code that needs them is deployed.
- **Decisions:** [ADR-0011](../adr/0011-in-app-messaging.md) (one table, RLS, Realtime, dock plus page)
- **Next / blocked on:**
  - The reply-policy fix was applied by Sanket in the SQL editor (15/15 live RLS checks pass). It isn't in the migration history; the file is safe to re-run.
  - A live two-account Realtime check.
  - Seed data (DATA-06).
  - The `huskyexchange.app` domain (team decision) for MAIL-02/03.

### 2026-11-15 — Photos are really deleted now (DATA-17)

- **Did:** Confirmed the bug: as the seller, the database showed **0 of their 3** `listing-photos` files, because the bucket had no SELECT policy. Storage's `remove()` only deletes files you can see, so it deleted nothing and still said "no error". Added an owner-only SELECT policy (applied to the live project). Added `removeListingPhoto()` in `src/lib/listingPhotos.js`, which treats "deleted nothing" as an error. Delete listing and Edit (replacing a photo) now use it and log a console error if the file stays.
- **Files:** `supabase/migrations/20261115180000_listing_photos_select_policy.sql`, `src/lib/listingPhotos.js`, `src/lib/listingPhotos.test.js`, `src/pages/listing.jsx`, `src/components/listings/ListingForm.jsx`
- **Verified:** the new tests failed first (the helper didn't exist). `npm test` (12 passed), lint, and build pass. Live check as the seller's role: sees 3 of their files after the policy (0 before); another user sees 0. Security advisors: only the known leaked-password warning.
- **Decisions:** none (the fix DATA-17 described)
- **Next / blocked on:** in-browser check that replacing and deleting a photo removes the file. Delete the 2 orphaned files from Oct 31 in the dashboard (Storage → listing-photos; SQL can't delete storage files). Then DATA-14.

### 2026-11-15 — Restore Sign out (SH-07)

- **Did:** Austin's direct push to main (d053ca6) replaced the nav with `TopNav`, and Sign out was lost, so nobody could sign out. Added a `SignOutButton` (signs out, then goes to `/signin`; shows the error if it fails) and put it on Settings. Removed the committed `.playwright-mcp/` screenshots and added the folder to `.gitignore`. Also merged the new main into the OPS-05 branch (PR #12) and commented on #10, which now conflicts with main.
- **Files:** `src/components/auth/SignOutButton.jsx`, `SignOutButton.test.jsx`, `src/pages/settings.jsx`, `.gitignore`
- **Verified:** both new tests failed first (the button didn't exist; the error test fails when the error handling is removed). `npm test` (8 passed), `npm run lint`, and `npm run build` pass.
- **Decisions:** none. The button lives on Settings because TopNav is also shown to guests and doesn't know whether you're signed in; Austin can move it into the nav later.
- **Next / blocked on:** review (Zane; tag Adel). Also unreviewed in d053ca6: about 10 MB of unused PNGs in `src/components/ui/`. Then DATA-17.

### 2026-11-14 — Vitest test runner (OPS-05)

- **Did:** Added Vitest 5, React Testing Library, user-event, jest-dom, and jsdom. Added `npm test` and `npm run test:watch`, a setup file (jest-dom checks and cleanup after each test), and a shared fake Supabase client, `createSupabaseMock()`, for tests. A sample test proves the fake browser, the jest-dom checks, and the mock all work. Also reviewed Zane's PR #10 (restyle): tested it against the real project and found the account dropdown is covered by the "Hello" pill on HotDeals (fix requested in the review).
- **Files:** `vite.config.js`, `package.json`, `src/test/setup.js`, `src/test/supabaseMock.js`, `src/test/setup.test.jsx`, `CLAUDE.md`
- **Verified:** `npm test` (2 passed), and both tests fail when their expected values are changed. `npm run lint` and `npm run build` pass. Zane's 9 tests should run under `npm test` once #10 is merged.
- **Decisions:** none. The stack was already chosen in testing.md.
- **Next / blocked on:** PR review (Zane). Then DATA-17 (deleting a listing leaves its photo in storage, confirmed: 2 orphaned files) and TEST-01.

### 2026-11-01 — Plan and docs synced with the built app (DATA-01, SH-01)

- **Did:** With the team lead's OK, updated the plan, ADRs, testing requirements, agents, and CLAUDE.md to match the code merged in #6. Ticked finished tasks, rewrote tasks that no longer matched (auth method, prices, routes, bucket names, "I'm interested" → messaging), added DATA-09..13, FEED-09, MSG-01..06, AUTH-07/08, SELL-06, TEST-01, SH-05/06, and moved messaging from the Backlog to my section.
- **Files:** `docs/PROJECT_PLAN.md`, `docs/adr/0005`, `0006`, `0007`, `0008`, new `0010-campuses-and-option-lists-in-code.md`, `docs/adr/README.md`, `docs/workflow/testing.md`, `.claude/agents/*.md`, `CLAUDE.md`, all four workstream logs
- **Verified:** the live schema, policies, buckets, and trigger checked with the Supabase MCP before rewriting ADR-0006
- **Decisions:** [ADR-0005](../adr/0005-auth-school-email-magic-link.md) revised (password plus a code once), [ADR-0006](../adr/0006-data-model-and-rls.md) rewritten (live schema), [ADR-0010](../adr/0010-campuses-and-option-lists-in-code.md) added
- **Next / blocked on:** SH-05, OPS-05

### 2026-11-01 — Security advisor fixes, Resend domain, team setup (DATA-11, MAIL-02, AUTH-03)

- **Did:** Ran the Supabase security advisors and fixed two warnings (pinned `search_path` on `restrict_to_northeastern`; revoked API access to `rls_auto_enable`). Found and fixed the live hook still allowing sign-ups with **no email**. Added `mail.huskyexchange.app` in Resend (DNS pending). Installed the team plugins and connected the Supabase, Resend, and context7 MCPs. Merged the team's CLAUDE.md, plan, and workflow docs into `page-setup`.
- **Files:** `supabase/security_fixes.sql`, `supabase/restrict_to_northeastern.sql`
- **Verified:** advisors re-run (only "leaked password protection" left). Hook called directly: `Test@Gmail.com` and a payload with no email are rejected, `Husky.H@Northeastern.edu` is accepted, and only `postgres`, `service_role`, and `supabase_auth_admin` can execute it.
- **Decisions:** none
- **Next / blocked on:** Resend DNS

### 2026-11-01 — Reassigned

- **Did:** Took over AUTH-03 (server-side school-email hook), SEC-07 (reports/abuse), and OPS-05 (Vitest) from Austin. Feed and Detail now copy Austin's TPL-02 and TPL-03.
- **Decisions:** none (team reshuffle; see the note at the top of PROJECT_PLAN.md)

### 2026-11-01 — Workstream created

- **Did:** Assigned in the project plan; subagent and log created.
- **Next / blocked on:** Phase 0 setup.

### 2026-10-31 — Listing page, campuses, accounts, profiles, Feed, rename (FEED-01/02/06/09, DATA-03/04/05/09/10, AUTH-02/05/07, SET-01, SELL-01/03/04)

- **Did:** Built most of the app in one push:
  - `listings` table plus RLS and a `listing-photos` bucket
  - Sell (photo from camera or library, shrunk in the browser), later moved into a shared `ListingForm` for Sell and Edit
  - guest browsing with column-level grants (no seller emails)
  - password accounts: sign up, sign in, reset password, change password with current-password check
  - `profiles` with an auto-create trigger, an `avatars` bucket, a profile page, and Settings
  - Feed with category / price slider / payment filters
  - 14 campuses with per-campus meetup spots (`listings.campus`, `profiles.campus`); the Feed defaults to your campus
  - listing page with Edit, Mark sold, and Delete (deletes the photo file too)
  - switched login codes to a 6-digit `{{ .Token }}` with no links, after Northeastern dropped emails
  - renamed the app to HuskyExchange
- **Files:** `supabase/listings.sql`, `guest_browsing.sql`, `profiles.sql`, `campuses.sql`; `src/pages/*`; `src/components/*`; `src/lib/*`; `src/App.jsx`; `src/App.css`
- **Verified:** `npm run lint` and `npm run build` after each step. Guest Feed and listing queries tested with curl and the anon key (they return listings and the seller's first name; `seller_email` is denied). Tested by hand in the browser.
- **Decisions:** guests can browse; prices are `numeric(10,2)`; option lists live in code ([ADR-0010](../adr/0010-campuses-and-option-lists-in-code.md)); passwords plus a code once ([ADR-0005](../adr/0005-auth-school-email-magic-link.md))
- **Next / blocked on:** email delivery to northeastern.edu

### 2026-10-30 — Server-side Northeastern-only rule (AUTH-03)

- **Did:** Added the "before user created" hook `public.restrict_to_northeastern`, so Supabase refuses to create accounts for non-`@northeastern.edu` emails.
- **Files:** `supabase/restrict_to_northeastern.sql`
- **Verified:** tested by temporarily skipping the form check; a Gmail address got the server's error
- **Decisions:** enforce on the server, not just in the form
- **Next / blocked on:** —

### 2026-10-25 — First login and route guard (AUTH-02, AUTH-05)

- **Did:** Built the magic-link login with Supabase, the session in `App.jsx`, sign out, and `RequireAuth` for Sell and Settings. Fixed `.env` (`VITE_SUPABASE_URL` had a `/rest/v1/` suffix). Fixed the ESLint config (`globals` was declared twice).
- **Files:** `src/pages/signin.jsx`, `src/App.jsx`, `src/components/RequireAuth.jsx`, `eslint.config.js`
- **Verified:** lint, build, and a manual login
- **Decisions:** none
- **Next / blocked on:** Supabase's built-in email rate limit

### 2026-10-04 to 2026-10-18 — Project setup

- **Did:** Vite + React app, Supabase client, page routing. Tried an Express server (`server/`, never committed); it isn't needed (ADR-0002, SH-06).
- **Files:** `src/lib/supabase.js`, `src/App.jsx`, `src/pages/*`
- **Decisions:** none
