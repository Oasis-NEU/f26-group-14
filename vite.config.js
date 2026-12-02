import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { configDefaults } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Settings for `npm test` (Vitest). See docs/workflow/testing.md.
  test: {
    environment: 'jsdom', // a fake browser, so components can render without opening Chrome
    setupFiles: './src/test/setup.js', // runs before every test file
    // Skip copies of the repo in .claude/worktrees (they'd run stale duplicate tests) and the
    // Deno tests in supabase/functions (run those with `deno test` in each function's folder).
    exclude: [...configDefaults.exclude, '.claude/**', 'supabase/functions/**'],
  },
})
