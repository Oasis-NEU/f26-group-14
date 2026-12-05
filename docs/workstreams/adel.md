# Adel — Workstream log

- **Owns:** Sign-in and sessions, Settings, Home, Terms page, Vercel deploys, CI
- **Claude subagent:** [`account-and-deploy`](../../.claude/agents/account-and-deploy.md). Start a session with *"Use the `account-and-deploy` agent to pick up my next task."*
- **Stack connection:** **Vercel**: run `/mcp` and sign in to vercel. Supabase Auth (through the `supabase:supabase` skill)
- **ADRs owned:** [0003 Hosting](../adr/0003-hosting-on-vercel.md), [0005 Auth](../adr/0005-auth-school-email-magic-link.md)
- **Tasks:** see your section in [PROJECT_PLAN.md](../PROJECT_PLAN.md)

## Current focus

_Next up (updated 2026-12-02, evening):_
- _Supabase Auth → URL Configuration: add https://huskyexchange.vercel.app and the preview pattern; check that sign-in works on the live site._
- _Loosen Vercel Deployment Protection so reviewers can open previews._
- _OPS-08: tell the team, then protect `main` (require a PR, 1 approval, `lint-and-build`; **not** "Supabase Preview")._
- _AUTH-08: check the Supabase plan; turn it on (Pro) or close it as won't-do (Free)._
- _#12 (Sanket) → then #22 (AUTH-06). #25 (SET-05) → Zane's review → deploy `delete-account`._
- _After #12: add `npm test` to CI. After #10, #13 and DS-03: finish wiring in AUTH-04, then HOME-02._

## Open questions / blockers

- **Already built by Sanket and merged to `main` (#6), so don't rebuild it:** sign in / sign up / reset password (email + password, a 6-digit code once; AUTH-02), `RequireAuth` with return-after-sign-in (AUTH-05), Settings profile (name, avatar, bio, campus) and change password (SET-01, AUTH-07). Your work there is reviewing ADR-0005 (AUTH-01), restyling onto TPL-04, `useSession` (AUTH-04), and tests (TEST-01). See "Where things stand" in PROJECT_PLAN.md.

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

### 2026-12-05 — huskyexchange.org connected; delete-account allows it (OPS-07)

- **Did:**
  - Bought `huskyexchange.org` through Vercel and connected it to Production. It shows Valid Configuration and loads.
  - Added `https://huskyexchange.org` to `ALLOWED_ORIGINS` in the `delete-account` function, so Delete account works on the new domain.
  - Updated the function's README, ADR-0012, ADR-0003 and the plan to name `.org`.
- **Files:** `supabase/functions/delete-account/handler.ts`, `delete_test.ts`, `README.md`; `docs/adr/0003-hosting-on-vercel.md`, `docs/adr/0012-delete-account-edge-function.md`; `docs/PROJECT_PLAN.md`
- **Verified:**
  - Wrote the tests first. 1 new "allows" test failed before the fix (35 passed, 1 failed); after it, `deno test supabase/functions/delete-account/` passes 36/36.
  - The new "does not allow" tests block look-alikes: `huskyexchange.org.evil.example`, `evilhuskyexchange.org`, `huskyexchangexorg` (an unescaped dot), `http://`, and `www.`.
  - **Not yet done:** deploying the function, Supabase URL Configuration, and an end-to-end check on `.org`.
- **Decisions:** the site uses `.org`. `www` is not allowed in CORS because it only redirects. Email stays on `mail.huskyexchange.app` for now (ADR-0003 says the team already owns `.app`).
- **Next / blocked on:**
  - After merge: `supabase functions deploy delete-account`, then the curl preflight check with `Origin: https://huskyexchange.org`.
  - Supabase → URL Configuration: set the Site URL to `https://huskyexchange.org` and add `https://huskyexchange.org/**`; keep the `vercel.app` entries.
  - Then redirect `huskyexchange.vercel.app` to `.org` (308), and tick OPS-07.
  - Ask the team what to do with `huskyexchange.app`: redirect it to `.org`, or leave it for email only.

### 2026-12-02 (late) — DATA-12 live; SET-02/03/04, HOME-01/02, AUTH-04 done; DS-03 and parts of #10 merged (DATA-02, DATA-12, SET-02..05, HOME-01, HOME-02, AUTH-04, DS-03)

- **Did:**
  - **DATA-02 (Adel ran it):** `migration repair`. The 3 remote-only history entries were marked reverted, after checking statement by statement that their SQL is already in the repo files, and the 7 repo files were marked applied. `migration list` now matches 7/7.
  - **DATA-12:** `db push --dry-run` showed only `20261202120000`; Adel ran `db push`. Then **#29** merged.
  - **SET-02/03/04 (#30):** Settings fields, merged after the columns were live.
  - **HOME-01 (#38):** tests for the guest landing.
  - **SET-05 hardening (#39):** the delete function's CORS is limited to our own origins, and the function was redeployed.
  - **From #10 (#40):** `npm run demo`, `search.test.js`, and the Canva mockups.
  - **DS-03 (#41):** Austin's profile menu, My listings and Sell restyle, merged with main (ListingForm keeps the DATA-17 photo cleanup). The menu's Log out uses a shared `signOutAndGoHome()`.
  - **HOME-02 (#42):** campus-filtered hot deals and a "Moving out soon" strip.
  - **Profile picture everywhere (#43):** nav and Home pill; it updates instantly after Save, via `profileEvents.js`.
  - **AUTH-04 (#44):** `AuthProvider` wraps the app, every page uses `useSession()`, and there's one subscription.
  - **Demo onboarding (#45):** rebuilt with the design system on main.
- **Verified:**
  - Guest checks on the live DB: the 5 new private profile columns give 42501; `id` and `first_name` are readable; the new listing columns are readable; `seller_email` gives 42501.
  - `supabase db lint`: clean.
  - Live CORS: our origin is echoed, and `evil.example` gets none.
  - CI passed on every PR, and each production deploy succeeded and was checked in the live bundle.
  - `npm test` 183/183.
- **Decisions:**
  - Messages from #10 waits for MSG-01/02 (there's no `messages` table yet).
  - #10's nav, Sell hub and moving background overlap DS-03, so that's a design call for Zane and Austin.
  - AUTH-08 is closed as won't-do (Free plan).
- **Next / blocked on:**
  - **OPS-07** (the custom domain) needs DNS access. After it, add the domain to the function's `ALLOWED_ORIGINS` and to Supabase's redirect URLs.
  - Adel to check the new Settings fields in the browser.
  - CLAUDE.md still says "App.jsx holds the session". Update it with `claude-md-management` (it needs approval).

### 2026-12-02 — Wire AuthProvider and useSession into the app (AUTH-04)
- **Did:** Wrapped `<App />` in `<AuthProvider>` (inside `<BrowserRouter>`) in `main.jsx` and deleted `App.jsx`'s own `getSession` / `onAuthStateChange`, so there's one subscription and one source of truth. `App.jsx` now reads `useSession()` only for the "already signed in" redirects on `/signin` and `/signup`. `RequireAuth`, `TopNav`, `ProfileMenu`, `ListingForm` and the pages (home, feed, orders, settings, listing, editlisting, profile, mylistings) read `useSession()` instead of a `session` prop; Sell and Terms no longer need the session at all (TopNav reads it). Behaviour is unchanged: no new queries for guests, same explicit columns.
- **Files:** `src/main.jsx`, `src/App.jsx`, `src/lib/auth.jsx` (exports `AuthContext` for tests), `src/components/auth/RequireAuth.jsx`, `src/components/ui/TopNav.jsx`, `src/components/ui/ProfileMenu.jsx`, `src/components/listings/ListingForm.jsx`, `src/pages/*.jsx`; tests: new `src/test/renderWithSession.jsx` and `src/App.test.jsx`, plus page and component tests switched to the helper.
- **Verified:** the new App test "subscribes to auth changes once" failed before the wiring (called 2 times) and passes after. `npm test` 176/176 (173 on main + 3 new), `npm run lint` and `npm run build` pass. `getSession` / `onAuthStateChange` are called only in `src/lib/auth.jsx`. Not yet checked in a browser or on a preview deploy.
- **Decisions:** none new; ADR-0005 updated.
- **Next / blocked on:** open the PR (needs Austin, plus Zane because it touches sessions), run `/security-review`, check sign-in / sign-out / an expired session on the preview deploy. CLAUDE.md's Layout still says App.jsx holds the session; update it with `claude-md-management:revise-claude-md`.

### 2026-12-02 — Move-out date, payment handles, and email preferences in Settings (SET-02, SET-03, SET-04)
- **Did:** Added a move-out date, a "Payment handles" section (Venmo, Zelle, an https:// payment link; it says they're visible to signed-in students and warns against entering card or bank details), and two email checkboxes to Settings. They're saved by the same "Save changes" button as the profile. Validation is in a new pure helper, `src/lib/profileValidation.js`, which matches the DATA-12 check constraints. Errors now show as `role="alert"`, and "Saved!" as `role="status"`. The profile update stays inline (no `src/lib/profiles.js` helper yet; that's Sanket's DATA-08).
- **Files:** `src/pages/settings.jsx`, `src/pages/settings.test.jsx`, `src/lib/profileValidation.js`, `src/lib/profileValidation.test.js`
- **Verified:** wrote the tests first and watched them fail (helper: module missing; page: 8 of 16 failing). Now `npx vitest run` passes 123/123 (86 on main), and `npm run lint` and `npm run build` pass. Not checked in the browser: the live database doesn't have the DATA-12 columns yet, so Settings can't load there.
- **Decisions:** none. The move-out date is checked against today only in the form, not in the database (a "today" check would break old rows).
- **Next / blocked on:** stacked on `data-12-profile-and-listing-columns`. **Don't merge or deploy before Sanket applies DATA-12**, or the Settings page fails to load (it selects the new columns). Then Austin checks it against TPL-04 and swaps in the shared Toast (DS-04).

### 2026-12-02 (evening) — Unblocked: Vitest, sign-out, delete account, photo cleanup; fixed the sign-out race (AUTH-06, SET-05, OPS-04, OPS-09)

- **Did** (with team permission to work on blockers):
  - Merged Sanket's **#12** (Vitest + SignOutButton) after verifying it on current `main` (54/54).
  - **AUTH-06:** #22 was auto-closed when its base branch was deleted, so I rebased it onto `main` as **#27** and merged it.
  - **#28:** CI now runs `npm test`.
  - **SET-05 (#25):** merged and **deployed** with `supabase functions deploy delete-account`. The real `deno test` passes 20/20.
  - Fixed Sanket's **#14** conflicts by merging `main` into his branch (no force-push), then merged it (86/86).
  - **#31** fixed a race: after Sign out, `RequireAuth`'s redirect to `/signin` could win over `navigate('/')`. A `signOutIntent` flag makes both go Home. Added a regression test that failed first.
  - **#32:** a manual "Run workflow" deploy button; `supabase/.temp/` gitignored; ESLint ignores `.vercel` and `.claude`; Vitest excludes `.claude/**` and `supabase/functions/**`.
  - Opened **#29** (DATA-12 columns, grants and RLS, 41 pgTAP checks) for Sanket, and **#30** (SET-02/03/04 Settings fields) as a draft that must wait until #29 is applied live.
- **Files:** `src/lib/signOutIntent.js`, `RequireAuth.jsx`, `SignOutButton.jsx`, `SignOutFlow.test.jsx`, `deploy.yml`, `.gitignore`, `eslint.config.js`, `vite.config.js`, `docs/PROJECT_PLAN.md` (AUTH-06 ticked)
- **Verified:**
  - CI passed on GitHub for #31 and #32 once Actions recovered. #27, #28, #25 and #14 were merged on local runs of the CI commands during the outage, with a comment on each PR.
  - The function from outside: no login gives 401, a fake JWT 401, CORS preflight 200.
  - The live bundle has Sign out, the sign-in notice and Delete account, and `service_role` appears 0 times.
  - The production deploy of `42c18e5` succeeded.
  - **Not yet done:** the end-to-end account delete with a throwaway user.
- **Mistakes and fixes:**
  - Twice, a worktree I'd created vanished and commands ran in the main folder. It was clean both times, and it was restored to `main` each time. Commands now use `cd … || exit 1` and check the branch first.
  - The Vercel CLI added `.env*` to `.gitignore` twice; both times it was reverted.
- **Decisions:** none new. The SET-05 deploy went ahead with team permission, before Zane's review; his questions stay open on #25.
- **Next / blocked on:**
  - **Sanket:** DATA-02 `migration repair` (include `20261115180000`), then apply #29. After that #30 can merge.
  - **Austin:** open DS-03. It conflicts with `main` in `ListingForm.jsx` since #14, and its sign-out ordering needs a fix.
  - **Zane + Austin:** #10.
  - **Me:** the delete end-to-end test, OPS-08, AUTH-08, OPS-07.

### 2026-12-02 — Live on Vercel; self-reviewed and merged 9 PRs (OPS-01, OPS-02, OPS-03, OPS-04, OPS-09, SEC-08, AUTH-01, AUTH-04, TEST-01)

- **Did:**
  - Self-reviewed each PR (mergeable, no overlap with teammates' open branches, not security-sensitive), then squash-merged, in order, **#15 → #17 → #16 → #19 → #21 → #23 → #24 → #18 → #20**.
  - Held **#25**: it edits `settings.jsx`, which DS-03 and #12 also change, and it needs Zane's security review. Held **#22**: it's stacked on Sanket's #12.
  - Set up Vercel without the org-level GitHub app:
    - `vercel link` (project `huskyexchange`), 4 `vercel env add` (URL and publishable key, for Production and Preview), and a 180-day token;
    - 3 repo secrets (`VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`);
    - deploys run from `.github/workflows/deploy.yml`.
  - First production deploy: https://huskyexchange.vercel.app.
  - This PR ticks the merged tasks and accepts ADR-0003.
- **Files:** this PR only changes `docs/PROJECT_PLAN.md`, `docs/adr/0003-hosting-on-vercel.md`, `docs/adr/README.md` and this log.
- **Verified:**
  - After each merge, checked with `git log origin/main`.
  - The Deploy and CI runs on `main` (`af0b0f6`) both succeeded.
  - Live site: `/`, `/feed`, `/terms`, `/listing/7` and `/settings` return 200; `/assets/<missing>.js` returns 404; the Supabase URL is in the bundle; `service_role` appears 0 times.
  - Fixed: the preview `VITE_SUPABASE_URL` had the key pasted into it, corrected and checked with `vercel env pull`.
  - Reverted Vercel's auto-added `.env*` line in `.gitignore`, which would have overridden `!.env.example`.
- **Debugging:** the Deploy workflow didn't run at first.
  - Ruled out: missing secrets, the file not being on GitHub, Actions being disabled, and an invalid file (`actionlint`: 0 errors).
  - Cause: a GitHub Actions outage (githubstatus.com: major outage; PR #20's merge ref was stale). It worked once Actions recovered.
- **Decisions:** ADR-0003 accepted (deploys through GitHub Actions, not Vercel's GitHub app, because that app needs an Oasis-NEU org owner).
- **Next / blocked on:**
  - **Sign-out:** `main` still has none. Sanket's #12 (which includes #13) merges cleanly and has no reviewers; I'm asking him to merge it.
  - **"Supabase Preview" fails on `main`** with "Remote migration versions not found in local migrations directory". It was already failing on `d053ca6`. This is Sanket's DATA-02 (`supabase migration repair`), not caused by these merges.
  - **Austin's DS-03 ProfileMenu** navigates before `await signOut()`, with no error check. Flagged to him.

### 2026-12-02 (night) — Night 2: sign-out, delete account, and auth test backfill (AUTH-06, SET-05, TEST-01)

- **Did:** Four more draft PRs. Each one was built by a subagent in its own worktree, then reviewed and fixed by the main session.
  - **#22 `auth-06-sign-out-home`** (a **stacked PR**, base `ops-05-vitest`, because it changes Sanket's SignOutButton from #13): sign-out now goes to `/`. `/signin` shows "Please sign in to continue." when `RequireAuth` sent the user there, which also covers expired or revoked sessions (Supabase fires `onAuthStateChange` with a null session).
  - **#23 `test-01-settings-tests`:** 9 SET-01 and AUTH-07 tests. After review, two assertions that couldn't fail now reset the mocks after page load; proven by deleting `.eq('id', userId)` and watching the test fail.
  - **#24 `test-01-auth-tests`:** `isAllowedEmail` extracted to `src/lib/email.js`, plus 26 AUTH-02 and AUTH-05 tests. A script broke the code 26 ways, and each break was caught.
  - **#25 `set-05-delete-account`:**
    - The `delete-account` Edge Function: the id comes from the token only; the **current password is re-checked on the server**; storage is wiped first, then `deleteUser`, and the rows cascade; depth and file caps.
    - An accessible `ConfirmDialog` (focus trap, Escape, inert background).
    - ADR-0012. It was renumbered from 0011, which the plan reserves for MSG-01.
- **Files:** `SignOutButton.jsx`, `signin.jsx`, `src/lib/email.js`, `signup.jsx` (+2), `src/lib/deleteAccount.js`, `src/components/ui/ConfirmDialog.jsx`, `settings.jsx` (a Delete account section), `supabase/functions/delete-account/*`, 9 new test files, ADR-0012, and ADR-0005 (+1 line, here)
- **Verified:**
  - Combined local branch (`main` + all 11 of Adel's branches + `ops-05-vitest`): `npm ci`, lint and build pass, and **82/82 tests** pass.
  - **110 dry-run merges**, with no conflicts.
  - Independent code review: no blockers; should-fix items applied.
  - Security review: no critical or high issues; the medium (re-authentication) and low (caps) findings are fixed.
  - **Not done:** real `deno test` (Deno isn't installed; the tests ran through a Vitest shim), screenshots, and deploying the Edge Function.
- **Decisions:** [ADR-0012](../adr/0012-delete-account-edge-function.md) (hard delete through an Edge Function, relying on the cascade, with server-side re-authentication).
- **Next / blocked on:**
  - Deploy `delete-account` after Zane's review.
  - #22 retargets to `main` when #12 merges.
  - Austin: a danger button variant, and an accessibility check of the sign-in notice.
  - Zane: the Deno test naming (`*_test.ts` vs the `*.test.ts` row) and the CORS origin.
  - Sanket: a `supabase/config.toml` with `verify_jwt = true` when he sets up the CLI (DATA-02).

### 2026-12-02 — Seven draft PRs: deploy, CI, Terms, env safety, ADRs, AuthProvider (OPS-01/03/04/09, SEC-08, AUTH-01/04)

- **Did:** Overnight session with Claude. Every branch is made from `origin/main` (`d053ca6`) and opened as a **draft** PR (#15–#21):
  - #16 `ops-03-spa-rewrite`: `vercel.json` rewrite to `/index.html`, except `/assets/`, plus a test
  - #15 `ops-04-ci`: CI workflow (`npm ci`, lint, build) on Node 22, with actions pinned to commit SHAs and Dependabot for actions. **It passed on GitHub on its own PR.**
  - #18 `sec-08-terms-page`: the `/terms` page in a `<main>` landmark, plus a smoke test
  - #17 `ops-09-gitignore-env` (new task): ignores `*.env`, `.env.*` and `.vercel`, and untracks `supabase.env`
  - #19 `auth-01-adr-0005-review`: ADR-0005 **Accepted**, with its known limits recorded; carries this log
  - #20 `ops-01-vercel-setup`: ADR-0003 setup section (stays Proposed until Vercel is linked)
  - #21 `auth-04-auth-provider`: `src/lib/auth.jsx` (`AuthProvider` and `useSession`), foundation only, not wired in yet. Includes a fix for a race the security review found: a sign-out arriving before the first `getSession()` answer was being overwritten.
- **Files:** `vercel.json`, `.github/workflows/ci.yml`, `.github/dependabot.yml`, `src/pages/terms.jsx`, `src/App.jsx` (+2), `src/lib/auth.jsx`, three test files, `.gitignore`, ADR-0003, ADR-0005, the ADR index, `PROJECT_PLAN.md` (🚧 lines), `testing.md` (an OPS-09 row)
- **Verified:**
  - `npm run lint` and `npm run build` pass on every branch.
  - Each new test was seen to fail, then pass.
  - On a local-only branch (`adel-local-preview` = `main` + all 7 branches + `ops-05-vitest`): `npm ci`, lint and build pass, and **19/19 tests** pass.
  - All 8 routes return 200 from the dev server.
  - 56 dry-run merges show no conflicts with each other or with teammates' open PRs (#10 already conflicts with `main` on its own).
  - An independent code review was run, and its 5 should-fix items and 4 nits were applied.
  - A security review (`ecc:security-reviewer`) found no critical, high or medium issues, and no secret anywhere in git history. Its two code-level lows were fixed: the AUTH-04 race and the Node pin.
  - **Not done:** 390px and 1280px screenshots (no Chrome installed) and a real Vercel preview.
- **Decisions:** ADR-0005 Accepted. No new ADRs.
- **Next / blocked on:**
  - Adel reviews the drafts and marks them ready.
  - The manual steps: OPS-01/02 Vercel, OPS-08 branch protection, AUTH-08.
  - Approve adding `/terms` to CLAUDE.md's routes.
  - AUTH-06 waits for #13 to reach `main`; the AUTH-04 follow-up waits for #10 and #13.
  - Not touched, because teammates' open branches rewrite these files: the HOME-02 campus filter and the Home loading flicker (#10 and DS-03 rewrite `home.jsx` and `App.jsx`).

### 2026-12-01 — ADR-0005 review, Home check, and setup checklists (AUTH-01, HOME-01/02, OPS-01/02/07/08, AUTH-08)

- **Did:** A read-only review of `main` (`d053ca6`); no files or settings were changed.
  - **AUTH-01:** ADR-0005 matches the code. Recommend "Accept with edits": say where sign-out lives, note that the domain hook only runs at sign-up (AUTH-09), say the return path keeps only the pathname, list account enumeration and AUTH-08 as accepted risks, and update the SMTP status.
  - **HOME-01/02:** partly done by Austin. The guest landing and a signed-in "hot deals" view exist, but there's no campus filter, no "moving out soon" strip (needs DATA-12), and no component tests.
  - **Checklists written** (with an undo step for each) for OPS-01/02 (Vercel and env vars), OPS-08 (protecting `main`), AUTH-08 (needs Supabase Pro), and OPS-07 (DNS; keep Resend's `mail.` records).
- **Files:** none changed
- **Verified:** spot-checked against `main`: Home has no campus filter, `supabase.env` isn't gitignored, `main` returns "Branch not protected", ADR-0005 status is Proposed, and the `/signin` TopBar "Login" goes to `/signup`.
- **Decisions:** none yet. The ADR-0005 edits are Adel's call.
- **Next / blocked on:**
  - Sign-out is missing on `main`: PR #13 merged into `ops-05-vitest`, not `main`.
  - Austin pushed 3 commits straight to `main`, which is why OPS-08 matters.
  - Fix `.gitignore` (`*.env`, `.env.*`, `.vercel`).
  - Vercel may need an Oasis-NEU org owner to approve the GitHub app.
  - The `vercel` CLI isn't installed. `gh` is logged in with admin rights.

### 2026-12-01 — Deploy config, CI, and Terms page built locally (OPS-03, OPS-04, SEC-08)

- **Did:** Built three tasks on separate local branches, each from `origin/main` (`d053ca6`). Not pushed, no PRs yet.
  - `ops-03-spa-rewrite` (`aadcdea`): `vercel.json` sends every path to `/index.html`, so deep links don't 404.
  - `ops-04-ci` (`a89bc4b`): `.github/workflows/ci.yml` runs `npm ci`, lint, and build on every PR and every push to `main`.
  - `sec-08-terms-page` (`ff4758d`): `/terms` page built from Austin's PageShell, TopNav, GlassCard, and Button, plus one public route in `App.jsx`.
- **Files:** `vercel.json`, `.github/workflows/ci.yml`, `src/pages/terms.jsx`, `src/App.jsx` (+2), `docs/PROJECT_PLAN.md` (one 🚧 line per branch)
- **Verified:** `npm run lint` and `npm run build` pass on all three branches. `/terms` returns 200 from the dev server. Not verified: 390px and 1280px screenshots (Playwright had no Chrome) and deep links on a real Vercel preview.
- **Decisions:** none. CI needs no GitHub secrets, because the build succeeds without `.env`.
- **Next / blocked on:** review, push, and open three PRs. Ask Austin where to link `/terms` (TopNav's links are hardcoded). Add the `vercel.json` test, the Terms smoke test, and `npm test` in CI once OPS-05 merges.

### 2026-11-01 to 2026-11-14 — Sign-out redirect, paused (AUTH-06)

- **Did:** On branch `auth-06-sign-out-redirect` (made from `c9ad7dd`), added `useNavigate` and `navigate('/')` after `await supabase.auth.signOut()` in `App.jsx`'s `handleSignOut`. **Uncommitted**: it's only in Adel's local checkout.
- **Files:** `src/App.jsx` (uncommitted)
- **Verified:** `npm run lint` and `npm run build` passed. A browser test landed on `/signin`, because the dev server had stopped and the tab was running old code. Not re-tested.
- **Decisions:** none
- **Next / blocked on:** Overtaken by `main`. Austin's `d053ca6` rewrote `App.jsx` and removed sign-out. Sanket's SignOutButton (#13, in `ops-05-vitest`) brings it back but goes to `/signin`. Once #13 is on `main`, redo AUTH-06 there: one line in `SignOutButton.jsx` plus its test, then expired sessions. The local App.jsx edit can be discarded.

### 2026-11-01 — Reassigned

- **Did:** Design template (DS-\*) moved to Austin. Took over AUTH-01/02/04/05/06, OPS-01/02/03/04/07, and SEC-08 from Austin. Subagent `design-system` was replaced by `account-and-deploy`.
- **Decisions:** none (team reshuffle; see the note at the top of PROJECT_PLAN.md)

### 2026-11-01 — Workstream created

- **Did:** Assigned in the project plan; subagent and log created.
- **Next / blocked on:** Phase 0 setup.
