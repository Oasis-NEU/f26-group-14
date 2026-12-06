# Austin — Workstream log

- **Owns:** **Full-time frontend:** design system, 5 page templates (`/templates/*`), motion and animation, the team's frontend-design guide
- **Claude subagent:** [`design-system`](../../.claude/agents/design-system.md). Start a session with *"Use the `design-system` agent to pick up my next task."*
- **Stack connection:** `frontend-design` skill (learn it first: FE-01); Playwright / Chrome DevTools MCP for screenshots and performance traces (no sign-in needed)
- **ADRs owned:** [0008 Design system](../adr/0008-design-system-and-styling.md), [0009 Motion](../adr/0009-motion-and-animation.md)
- **Tasks:** see your section in [PROJECT_PLAN.md](../PROJECT_PLAN.md)

## Current focus

_Next up: FE-01 (learn the frontend-design skill on a throwaway page), FE-02 (team design guide), then DS-01 through DS-04. Templates in this order: TPL-02 → TPL-04 → TPL-03 → TPL-05 → TPL-01._

## Open questions / blockers

- **Most real pages already exist in `main` (merged in #6)** with temporary styles in `src/App.css`: Feed (campus select, category chips, two-handle price slider, payment chips), listing page, Sell/Edit form, profile, Settings, sign in / sign up. Base the templates on their real content. `ListingCard` and `Avatar` already exist in `src/components/`. Details are in ADR-0008 (current state) and TPL-02..04 in the plan.

## Log

Newest entry first, one per working session or PR. Your Claude writes these and you skim and correct them. Use this format:

```
### YYYY-MM-DD — Short title (TASK-IDs)
- **Did:** what changed, in a sentence or two
- **Files:** key files touched
- **Verified:** lint / build / screenshots / advisors / test email (what you actually ran)
- **Decisions:** ADR link, or "none"
- **Next / blocked on:** ...
```

### 2026-12-06 — Huskies clear, send box, listing back button and glass (DS-09)
- **Did:** The peeking husky in the bottom-right now stands left of the fixed "Messages" chat button instead of under it. The Messages panel has a ledge under the list and send box so the glass huskies aren't covered, and the Sell form has a bit more room under Post. The send box (Messages page and chat dock) is now the Item Browser's glass search pill with a round red send button inside. The listing page has a "Back to Item Browser" button (steps back in history, or goes to `/feed` when opened from a shared link), and its info column is a glass window, so the cursor glow and ripples work on it. The Item Browser now keeps its search and filters in the address (`/feed?q=desk&campus=Boston&cat=Furniture&pay=Venmo&min=5&max=40`), replacing it as you type so Back still leaves in one step, so Back from a listing (or a reload, or a shared link) brings the same results back. Bad values in the address are dropped, and choosing All campuses sticks instead of the profile campus coming back.
- **Files:** `src/pages/feed.test.jsx` (new), `src/App.css`, `src/motion.css`, `src/components/messages/ConversationThread.jsx`, `src/pages/listing.jsx`, `src/components/ui/ItemCard.jsx` (new `state` prop), `src/pages/feed.jsx`
- **Verified:** `npm run lint`, `npm run build`, screenshots at 1280px in `npm run demo` (Messages with a thread open, Sell scrolled to the bottom, listing from the Item Browser, Back returns to `/feed`, ripples fire on the listing card). `npm test` 272/272 on Node 22.23.5 (22.14 is too old for jsdom 31's undici; CI's `node-version: 22` gets a new enough one). Browser check: search + filter → listing → Back restores both.
- **Decisions:** none
- **Next / blocked on:** Sanket should review the `feed.jsx` change (his page). Scroll position isn't restored on Back yet; the page lands at the top.

### 2026-12-04 — Sanket merged the Red Glass design into main's code (DS-03 / MOTION partial)
- **Did:** Sanket cherry-picked Austin's two new commits ("Animated UI", "UI Animated") onto `ds-03-red-glass-motion`, a fresh branch from `main`. Austin's branch is untouched, and Austin stays the author. "UI nearly complete" was already in `main` through Adel's #41. Where Austin's code and `main` disagreed, `main`'s features stay and Austin's design sits on top:
  - App, RequireAuth, TopNav, ProfileMenu: `useSession()`, not a second `getSession()`.
  - The Messages link, its unread badge, and the chat dock.
  - `signOutAndGoHome()`, now inside `useAsyncAction`.
  - Settings' SET-02..05 fields, now with `Select`.
  - `ListingForm`'s photo cleanup.
- **Also changed:**
  - Messaging recolored from blue to the red palette.
  - On phones under 640px the nav links get their own row that scrolls sideways (Orders, Sell, Messages and the avatar were cut off).
  - The listing photo input got `aria-label="Listing photo"`.
  - TopNav skips `ResizeObserver`, and glassRipple skips `matchMedia`, when the browser lacks them.
- **Files:** see Sanket's log for 2026-12-04; ADR-0013 records the palette and loading-screen decision you asked for.
- **Verified:** lint, build, 264/264 tests (new: `Select.test.jsx`, `useAsyncAction.test.jsx`), and demo-mode screenshots at 1280px and 390px, including signed-in pages: My listings, listing page, Settings, Sell.
- **Decisions:** [ADR-0013](../adr/0013-red-glass-theme-and-loading-screen.md) (Proposed)
- **Next / blocked on:** Austin to compare the merged result with his branch and flag anything that looks different. A proper mobile menu (DS-03) is still open.

### 2026-12-02 — Adel finished and merged DS-03 into main's code (DS-03 partial)
- **Did:** Adel took over Austin's unmerged branch and merged `main` into a copy of it (`ds-03-profile-menu-sell-restyle-merge`; Austin's branch is untouched). `ListingForm` keeps Austin's restyle **and** main's DATA-17 fix (`removeListingPhoto`, with a logged error if the old photo isn't deleted). The account menu's "Log out" now signs out **before** leaving the page, through a shared `signOutAndGoHome()` that `SignOutButton` also uses, and shows the error inline if signing out fails. The new Terms page passes `session` to `TopNav`.
- **Files:** `src/components/listings/ListingForm.jsx`, `src/components/ui/ProfileMenu.jsx`, `src/components/auth/SignOutButton.jsx`, `src/lib/signOut.js` (new), `src/pages/terms.jsx`; tests: `ProfileMenu.test.jsx`, `mylistings.test.jsx`, `ListingForm.test.jsx` (new), plus a supabase mock in `terms.test.jsx` and a ProfileMenu stand-in in `settings.test.jsx`
- **Verified:** `npm ci`, `npm run lint`, `npm run build`, `npm test` (148 passed). No new screenshots.
- **Decisions:** none
- **Next / blocked on:** Austin to review the Log out error placement and the open DS-03 items (mobile nav at 390px, guest nav), then open the PR.

### 2026-11-18 — Red Glass theme, motion, loading screen, guarded backend buttons (DS-03 / MOTION partial)
- **Did:** Recolored the whole UI from blue to Northeastern red and black ("Red Glass": same glass layout, new tokens in `index.css`, gradients and glass edges in `App.css`, rings hue-rotated). `ItemCard` is now photo first with a hanging price tag. Added `src/motion.css` (motion tokens live in `index.css`): staggered card pop-in, tag swing and sun bob on card hover, "Sold" stamp, button press and shine, picked-chip pop, drifting rings, all under `prefers-reduced-motion: no-preference`. Wired up `useRouteTransition` (View Transitions cross-fade between pages) and added a boot `LoadingScreen` (swinging price tag, covers the app until the session resolves; 600 ms minimum, 5 s cap) plus an inline `Loader` for page data. Every button that calls Supabase now runs through the new `useAsyncAction` hook and `Button` `pending` prop: one request at a time, and the button's disabled/spinner/label follow the request. This also fixes My listings, where a single `busyId` let one row's finish re-enable another row mid-request, and adds guards to log out, "email me a code", and "Send a new code". Fixed the clipped hero title at 390px. The loading screen is now a pair of automatic glass doors (`LoadingScreen.jsx`, `motion.css`): slim white frames and pull bars, frosted rose glass you can see a lobby through (ceiling lights, wall, floor, red carpet, all CSS gradients), and the name split across them ("Husky" on the left door, "Exchange" on the right). The name pulses while loading; when loading ends it holds for a beat, then the doors slide apart carrying the name, and the lobby fades into the app (EXIT_MS 1250 = 0.25s beat + 1s slide). The old curtain, tag, gold trim and loading dots are gone. Three red/grey huskies hop as the doors open. Huskies now only use grey and red coats. Top nav slimmed to about 56px. Floating search: `SearchBar.jsx` is replaced by three components. `SearchField` (the glass input) and `FilterButton` (sliders, badge, open state) each work alone; `SearchFilterBar` composes them into one floating object. It pins under the nav once it would scroll off (IntersectionObserver on a zero-height sentinel, no scroll listener). Its frosted full-width background starts as exactly the nav's tint and blur (no border lines on either, 1px overlap so no hairline) and fades out downward via a mask, so nav and bar read as one soft gradient, not stacked bands, The page heading just scrolls away and nothing replaces it while pinned, so only the search and filter controls remain. Padding never changes when it pins, so no layout jump. The filter panel is passed in as children, so it opens inside the floating bar (max-height keeps it on screen, no `overscroll-behavior` so the wheel still scrolls the page). `TopNav` publishes its real height as `--topnav-h` (77px when it wraps on a phone) so the bar sits flush under it. Filters + avatars: the Feed's filter panel is now a wide glass strip above the results (3 columns: Campus / Price / Accepts, Category full width; 2 columns under 900px, 1 under 560px) so opening it never narrows the grid (grid stays 1056px). The filters button is a glass circle with sliders whose knobs slide on hover, a red badge with the active-filter count, and an open state (`SearchBar.jsx` takes `filtersOpen`, `filterCount`, `filtersId`). New `DefaultAvatar.jsx`: a glass husky face (translucent fill, white edges, glint, rose glass circle via `--avatar-glass`) whose tint (grey or red shade) is picked from a stable seed (user id), used by `ProfileIcon`, `Avatar` (profile, listing, Settings) and `UserPill`, replacing the white silhouette and first-letter circles. Sell form rework: new `src/components/ui/Select.jsx` replaces every native `<select>` (sell, sign up, Settings, Feed filter): a button plus a profile-menu-style glass list in a portal (so cards can't clip it), full keyboard support (arrows, Home/End, Page keys, Enter/Space, Escape, Tab) and type-ahead, ARIA select-only combobox pattern, arrow fixed 16px from the right edge. Photo is one full-width "Upload photo" box with a single `accept="image/*"` input and no `capture`, so phones offer camera or library natively; "Change photo" / "Remove photo" appear once there is a photo. The box also takes drag and drop (highlight plus "Drop to upload / replace photo" overlay, first image wins, non-images get an error, and a window-level guard stops a missed drop from opening the file in the tab). "How it shows in the feed" is now a section under the form with a proper title instead of a side column. The sell panel has extra bottom padding so the Post button clears the glass huskies. Glass windows (`.glass`, `.form-card`) now have two frosted glass huskies on their bottom edge (an inline SVG data-URI on `::before/::after` in `App.css`, behind the content). New `src/lib/glassRipple.js`: one passive document listener; over a glass window, a glow follows the cursor and rings ripple out (rose -> red -> coral), a click/tap drops a bigger ring; max 6 rings per window, one overlay element created on first touch, off for reduced motion and ignores touch-drag. Measured while dragging across cards: median frame 16.7 ms, worst 18.8 ms. Added `Husky.jsx` and `HuskyLayer.jsx`: a husky in a new coat runs across the screen on every page change, and two more peek over the bottom edge while you browse and slowly change coat color. They are small inline SVGs; only `transform` animates (plus a coat `fill` on a few tiny shapes), they never catch clicks, pause when the tab is hidden, and are hidden for `prefers-reduced-motion`. Measured in headless Chrome with the runner and both peekers going (20 animations): avg frame 16.4 ms, worst 17.8 ms. `useRouteTransition` now swallows the "Transition was skipped" rejection. The top nav is now sticky (`.topnav` in `App.css`): a full-width frosted bar via `::before`, and `.page-shell` uses `overflow-x: clip` because `hidden` stops sticky from working.
- **Files:** `src/lib/useAsyncAction.js`, `src/lib/useRouteTransition.js`, `src/motion.css`, `src/components/ui/{Button,ItemCard,PhotoPlaceholder,Loader,LoadingScreen,ProfileMenu}.jsx`, `src/App.jsx`, `src/index.css`, `src/App.css`, and the pages/forms that call the backend (`signin`, `signup`, `resetpassword`, `settings`, `listing`, `mylistings`, `VerifyCodeForm`, `ListingForm`)
- **Verified:** `npm run lint`, `npm run build`; Playwright at 1280px and 390px (guest home, feed, loading screen, a page transition, reduced layout). Double-click test on the sign-in form: two clicks in the same tick sent one Supabase request, and the button showed "Signing in..." then recovered. **Not run:** signed-in pages (My listings, listing page, Settings, Sell) and the Supabase advisors, since no test login was available. No `npm test` exists yet (OPS-05).
- **Decisions:** none written up yet. Worth an ADR: the Red Glass palette (supersedes the blue in ADR-0008) and adding a boot loading screen.
- **Next / blocked on:** check the signed-in screens with a real account (card tags on My listings/Profile/Orders, Mark sold, Delete). Add Vitest tests for `useAsyncAction` once OPS-05 lands. Top nav still overflows at 390px (DS-03).

### 2026-11-15 — Profile menu, Sell restyle, My listings, HotDeals nav (DS-03 partial)
- **Did:** Avatar in `TopNav` now opens an account menu (View profile, Edit profile, My listings, Log out); `TopNav` takes `session` instead of `profileHref`. HotDeals gets the top nav, with the HELLO pill moved into the hero card. Sell form restyled into the glass + chip language (single-select chips for category/condition, payment chips, photo drop tile, live feed-card preview); Edit listing shares it. New `/sell/listings` screen lists your listings (For sale / Sold) with Edit and Mark sold / Relist, linked by New listing / My listings tabs.
- **Files:** `src/components/ui/ProfileMenu.jsx`, `TopNav.jsx`, `src/components/listings/ListingForm.jsx`, `SellTabs.jsx`, `src/pages/mylistings.jsx`, `sell.jsx`, `home.jsx`, `App.jsx`, `App.css`
- **Verified:** `npm run lint`, `npm run build`; Playwright screenshots at 1280px and 390px using a fake session (layout only, since data calls fail without a real login)
- **Decisions:** none
- **Next / blocked on:** check with a real account that cards load on My listings and that posting a listing works. The top nav still overflows at 390px, which hides the avatar menu on phones. That needs the mobile nav from DS-03.

### 2026-11-01 — Reassigned

- **Did:** Moved to full-time frontend. Took over DS-\* from Adel; new FE-\*, MOTION-\*, and TPL-01..05 (five page templates). AUTH/SEC/OPS tickets went to Adel, Sanket, and Zane. Subagent `auth-and-security` was replaced by `design-system`.
- **Decisions:** none (team reshuffle; see the note at the top of PROJECT_PLAN.md)

### 2026-11-01 — Workstream created

- **Did:** Assigned in the project plan; subagent and log created.
- **Next / blocked on:** Phase 0 setup.
