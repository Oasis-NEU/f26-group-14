# Adel — Workstream log

- **Owns:** Sign-in and sessions, Settings, Home, Terms page, Vercel deploys, CI
- **Claude subagent:** [`account-and-deploy`](../../.claude/agents/account-and-deploy.md). Start a session with *"Use the `account-and-deploy` agent to pick up my next task."*
- **Stack connection:** **Vercel**: run `/mcp` and sign in to vercel. Supabase Auth (through the `supabase:supabase` skill)
- **ADRs owned:** [0003 Hosting](../adr/0003-hosting-on-vercel.md), [0005 Auth](../adr/0005-auth-school-email-magic-link.md)
- **Tasks:** see your section in [PROJECT_PLAN.md](../PROJECT_PLAN.md)

## Current focus

_Next up: OPS-01 (Vercel preview deploys) and AUTH-01, then AUTH-02, AUTH-04, and AUTH-05 so the others can test signed-in pages. Build pages from Austin's templates (TPL-04 for sign-in and Settings, TPL-01 for Home)._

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

### 2026-11-01 — Started sign-out redirect (AUTH-06)

- **Did:** Branched `auth-06-sign-out-redirect` off `main` and marked AUTH-06 🚧 in the plan. Scope: after signing out, go to `/`, and handle expired sessions gracefully. In progress.
- **Did (2026-11-14):** `handleSignOut` now calls `navigate('/')` after `await supabase.auth.signOut()`, so signing out from any page lands on Home and never on `/signin`.
- **Files:** `src/App.jsx`, `docs/PROJECT_PLAN.md`
- **Verified:** `npm run lint` passes, `npm run build` passes. Browser check from `/settings`: pending
- **Decisions:** none
- **Next / blocked on:** handle expired sessions gracefully (the second half of AUTH-06). The required test ("Sign out calls `signOut` and goes to `/`", from testing.md) is blocked on OPS-05 (Vitest), so verify by hand for now.

### 2026-11-01 — Reassigned

- **Did:** Design template (DS-\*) moved to Austin. Took over AUTH-01/02/04/05/06, OPS-01/02/03/04/07, and SEC-08 from Austin. Subagent `design-system` was replaced by `account-and-deploy`.
- **Decisions:** none (team reshuffle; see the note at the top of PROJECT_PLAN.md)

### 2026-11-01 — Workstream created

- **Did:** Assigned in the project plan; subagent and log created.
- **Next / blocked on:** Phase 0 setup.
