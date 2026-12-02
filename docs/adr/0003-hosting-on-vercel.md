# 0003. Host the frontend on Vercel

- **Status:** Proposed
- **Date:** 2026-11-01
- **Owner:** Adel
- **Related tasks:** OPS-01, OPS-02, OPS-03, SEC-02

## Context

We need to host a static Vite build, get a preview deploy for each PR, and set custom response headers (ADR-0004). The team already has the Vercel and Railway plugins set up.

## Options considered

1. **Vercel**: free for static sites, preview deploy per PR, headers and SPA rewrites in one `vercel.json`, and the `vercel:deploy` / `vercel:env` skills are already installed.
2. **Railway**: runs containers. A good fit if we need a long-running server, but more than a static SPA needs.
3. **Netlify / Cloudflare Pages**: comparable to Vercel, but nobody has them set up.

## Decision (proposed)

Vercel. If we later need a long-running server (for example, Stripe webhooks), we either put it on Railway or use a Supabase Edge Function, and record that in a new ADR.

## How it's set up

Fill in the URLs once OPS-01 is done, then set the status to Accepted.

- **Project:** import `Oasis-NEU/f26-group-14` into Vercel with the Vite preset. Install with `npm ci`, build with `npm run build`, output to `dist`, root `./`. Linking the org may need an Oasis-NEU owner to approve Vercel's GitHub app. Limit it to this repo only.
- **Branches:** `main` is production. Every other branch, including PR branches, gets a preview deploy, and the Vercel bot comments the URL on the PR. Set preview "Deployment Protection" so reviewers can open previews (they aren't on our Vercel team).
- **Env vars (OPS-02):** only `VITE_SUPABASE_URL` (ending at `.supabase.co`) and `VITE_SUPABASE_PUBLISHABLE_KEY`, set for Production and Preview. Vite bakes `VITE_` values into the JavaScript **at build time**, so:
  - a deploy built without them is a blank page, because `src/lib/supabase.js` throws;
  - changing one needs a redeploy;
  - anything in a `VITE_` variable is public. The service-role key and the Resend key never go here; they live in Supabase Edge Function secrets (ADR-0002).
- **SPA rewrite (OPS-03):** `vercel.json` sends every path except `/assets/…` to `/index.html`. Vercel serves real files (JS, CSS, images) first and only rewrites paths that don't match a file, so `/feed` loads the app and React Router draws the page. `/assets/` is left out so a missing built file (for example, an old JS chunk after a deploy) is a real 404, not `index.html` served as JavaScript.
- **Supabase Auth URLs:** under Authentication → URL Configuration, set the Site URL to the production URL and add the production and preview URL patterns (`https://<project>.vercel.app/**` and the preview pattern copied from a real preview URL) to Redirect URLs. Keep `http://localhost:5173/**`.
- **Production URL:** _TBD (`<project>.vercel.app`, then `huskyexchange.app` in OPS-07)_
- **Rollback:** Vercel keeps every deploy. Deployments → pick the last good one → "Promote to Production" switches back instantly without a rebuild.

## Consequences

- `vercel.json` holds the SPA rewrite (OPS-03) and the security headers (SEC-02).
- Env vars are managed in the Vercel dashboard or with `vercel env`. Preview and production can get separate values; today both point at the one Supabase project.
- CI (OPS-04, GitHub Actions) and Vercel both build every PR. CI is the merge gate (lint, build, and later tests). Vercel gives reviewers a live preview.
- When `huskyexchange.app` moves to Vercel (OPS-07), only add the A and CNAME records for the site. The Resend records under `mail.huskyexchange.app` must stay, and the nameservers must not move to Vercel.
