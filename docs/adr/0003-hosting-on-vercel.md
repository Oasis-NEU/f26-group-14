# 0003. Host the frontend on Vercel

- **Status:** Accepted 2026-12-02 by Adel (OPS-01). Live at https://huskyexchange.vercel.app
- **Date:** 2026-11-01
- **Owner:** Adel
- **Related tasks:** OPS-01, OPS-02, OPS-03, SEC-02

## Context

We need to host a static Vite build, get a preview deploy for each PR, and set custom response headers (ADR-0004). The team already has the Vercel and Railway plugins set up.

## Options considered

1. **Vercel**: free for static sites, preview deploy per PR, headers and SPA rewrites in one `vercel.json`, and the `vercel:deploy` / `vercel:env` skills are already installed.
2. **Railway**: runs containers. A good fit if we need a long-running server, but more than a static SPA needs.
3. **Netlify / Cloudflare Pages**: comparable to Vercel, but nobody has them set up.

## Decision

Vercel. If we later need a long-running server (for example, Stripe webhooks), we either put it on Railway or use a Supabase Edge Function, and record that in a new ADR.

## How it's set up

- **Deploys run from GitHub Actions** (`.github/workflows/deploy.yml`), not Vercel's GitHub app. Installing that app on the Oasis-NEU organization needs an org owner. Actions only needs repo secrets, which a repo admin can set. Each run does `vercel pull`, then `vercel build`, then `vercel deploy --prebuilt`, with the Vercel CLI pinned like the other actions.
- **Project:** created once with `npx vercel link` (Vite preset: `npm ci`, `npm run build`, output `dist`), with no Git connection. Repo secrets: `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` (the IDs are in `.vercel/project.json`, which is gitignored). Until the secrets exist, the workflow skips itself.
- **Branches:** every PR from this repo gets a preview deploy, and the workflow comments its URL on the PR. A push to `main` deploys to production. PRs from forks are skipped, because GitHub never gives them secrets. Set preview "Deployment Protection" in Vercel so reviewers can open previews.
- **Env vars (OPS-02):** only `VITE_SUPABASE_URL` (ending at `.supabase.co`) and `VITE_SUPABASE_PUBLISHABLE_KEY`, set for Production and Preview. Vite bakes `VITE_` values into the JavaScript **at build time**, so:
  - a deploy built without them is a blank page, because `src/lib/supabase.js` throws;
  - changing one needs a redeploy;
  - anything in a `VITE_` variable is public. The service-role key and the Resend key never go here; they live in Supabase Edge Function secrets (ADR-0002).
- **SPA rewrite (OPS-03):** `vercel.json` sends every path except `/assets/…` to `/index.html`. Vercel serves real files (JS, CSS, images) first and only rewrites paths that don't match a file, so `/feed` loads the app and React Router draws the page. `/assets/` is left out so a missing built file (for example, an old JS chunk after a deploy) is a real 404, not `index.html` served as JavaScript.
- **Supabase Auth URLs:** under Authentication → URL Configuration, set the Site URL to the production URL and add the production and preview URL patterns (`https://<project>.vercel.app/**` and the preview pattern copied from a real preview URL) to Redirect URLs. Keep `http://localhost:5173/**`.
- **Production URL:** https://huskyexchange.vercel.app, deployed from `main` by `deploy.yml` (first deploy: `af0b0f6`, #20, 2026-12-02). The Vercel project is `huskyexchange` in the `f26-group` scope. **Custom domain (OPS-07, 2026-12-05):** `huskyexchange.org`, bought through Vercel and connected to Production; `huskyexchange.vercel.app` stays connected for now.
- **Deployment Protection:** Vercel protects deployment and preview URLs by default (visitors without a Vercel login get a 302 redirect to Vercel's sign-in), while the production address is public. Loosen it for previews if reviewers outside the Vercel team need them.
- **Token:** `VERCEL_TOKEN` was created 2026-12-02 with a 180-day expiry. Renew it before ~late May 2027: create a new token, then `gh secret set VERCEL_TOKEN`.
- **Rollback:** Vercel keeps every deploy. Deployments → pick the last good one → "Promote to Production" switches back instantly without a rebuild.

## Consequences

- `vercel.json` holds the SPA rewrite (OPS-03) and the security headers (SEC-02).
- Env vars are managed in the Vercel dashboard or with `vercel env`. Preview and production can get separate values; today both point at the one Supabase project.
- CI (OPS-04, GitHub Actions) and Vercel both build every PR. CI is the merge gate (lint, build, and later tests). Vercel gives reviewers a live preview.
- The site uses `huskyexchange.org` (OPS-07). If `huskyexchange.app` is ever pointed at the site too, only add the A and CNAME records for it. The Resend records under `mail.huskyexchange.app` must stay, and the nameservers must not move to Vercel.
