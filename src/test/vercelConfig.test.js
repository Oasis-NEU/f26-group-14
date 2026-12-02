// OPS-03: vercel.json must send every path to index.html, so deep links like
// /listing/123 load the app instead of a Vercel 404. See docs/adr/0003-hosting-on-vercel.md.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Vitest runs from the repo root, where vercel.json lives.
const config = JSON.parse(readFileSync('vercel.json', 'utf8'))

// A sample of real app routes, including nested ones.
const APP_PATHS = ['/', '/feed', '/listing/123', '/listing/123/edit', '/profile/abc', '/terms']

describe('vercel.json', () => {
  it('rewrites every path to /index.html', () => {
    const spaRewrite = (config.rewrites ?? []).find((rule) => {
      // Vercel's `source` is a path pattern; `/(.*)` matches any path.
      const pattern = new RegExp(`^${rule.source}$`)
      return APP_PATHS.every((path) => pattern.test(path))
    })

    expect(spaRewrite).toBeDefined()
    expect(spaRewrite.destination).toBe('/index.html')
  })
})
