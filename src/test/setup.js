// Runs before every test file (see `test.setupFiles` in vite.config.js).
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'
// Adds extra checks like expect(element).toBeInTheDocument() and .toHaveTextContent()
import '@testing-library/jest-dom/vitest'

// jsdom has no real scrolling and prints "Not implemented" when the page-transition code
// (src/lib/useRouteTransition.js) scrolls to the top on a new page. Make it a quiet no-op.
window.scrollTo = () => {}

// Remove whatever the last test drew on the fake page, so tests don't affect each other.
afterEach(() => {
  cleanup()
})
