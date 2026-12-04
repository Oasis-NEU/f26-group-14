import { useEffect, useLayoutEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { useLocation, useNavigationType } from 'react-router-dom'

// Smooth page-to-page navigation for the whole app.
//
// Returns the location <Routes> should render. When the pathname changes, we
// keep rendering the old page for one more moment, ask the browser for a View
// Transition (it snapshots the old page), then swap to the new page inside the
// transition so the browser cross-fades between the two. This catches every
// kind of navigation — <Link>, navigate(), <Navigate>, back/forward — so no
// page has to opt in.
//
// Falls back to an instant swap when the browser has no View Transitions API
// (older Firefox) or the user prefers reduced motion. Search/hash-only changes
// never animate.
//
// Also scrolls to the top on forward navigations (BrowserRouter doesn't), so
// a new page never opens halfway down. Back/forward keeps the browser's own
// scroll restoration.
function canAnimate() {
  return (
    typeof document !== 'undefined' &&
    typeof document.startViewTransition === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export default function useRouteTransition() {
  const location = useLocation()
  const navigationType = useNavigationType()
  const [shownLocation, setShownLocation] = useState(location)

  const pathChanged = shownLocation.pathname !== location.pathname
  const animate = pathChanged && canAnimate()

  // Not animating: adopt the new location right away, during render.
  if (shownLocation !== location && !animate) {
    setShownLocation(location)
  }

  useEffect(() => {
    if (!animate) return
    const root = document.documentElement
    // The class turns on view-transition-name for shared elements (the top
    // nav). It's only set while transitioning because a named element blocks
    // backdrop-filter blur for anything inside it (the profile menu).
    root.classList.add('route-transitioning')
    const transition = document.startViewTransition(() => {
      flushSync(() => setShownLocation(location))
    })
    // A transition that gets replaced by a newer one (e.g. a redirect right after
    // a click) rejects `ready` with "Transition was skipped". That's expected, so
    // swallow it instead of logging an unhandled rejection.
    transition.ready.catch(() => {})
    transition.finished.finally(() => {
      root.classList.remove('route-transitioning')
    })
  }, [animate, location])

  // Runs synchronously inside flushSync above, so the new page is captured
  // already scrolled to the top.
  useLayoutEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0)
  }, [shownLocation.pathname, navigationType])

  return shownLocation
}
