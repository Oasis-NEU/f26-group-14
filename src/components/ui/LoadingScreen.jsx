import { useEffect, useState } from 'react'

const EXIT_MS = 1250 // must match --beat-ms + --door-ms in motion.css (0.25s + 1s)

// Full-screen automatic glass doors shown while the app works out who is
// signed in. Two steel-framed glass doors meet in the middle with the name
// printed across them ("Husky" on the left door, "Exchange" on the right), and
// a lobby glows behind the glass. The name pulses while we wait. When `visible`
// turns false it holds still for a beat, then the doors slide apart (taking the
// name with them), the lobby fades into the app, and the whole thing removes
// itself from the page.
//
//   visible - true while the app is still loading. One-way: once it has been
//             false and the doors have opened, it doesn't come back.
export default function LoadingScreen({ visible }) {
  const [mounted, setMounted] = useState(true)

  useEffect(() => {
    if (visible) return
    const timer = setTimeout(() => setMounted(false), EXIT_MS)
    return () => clearTimeout(timer)
  }, [visible])

  if (!mounted) return null

  return (
    <div
      className={visible ? 'loading-screen' : 'loading-screen loading-screen--hide'}
      role="status"
      aria-live="polite"
      aria-hidden={!visible}
    >
      <div className="loading-screen__lobby" aria-hidden="true" />

      <div className="door door--left" aria-hidden="true">
        <div className="door__glass">
          <span className="door__label">Husky</span>
        </div>
        <span className="door__handle" />
      </div>

      <div className="door door--right" aria-hidden="true">
        <div className="door__glass">
          <span className="door__label">
            <strong>Exchange</strong>
          </span>
        </div>
        <span className="door__handle" />
      </div>

      <span className="sr-only">Loading HuskyExchange</span>
    </div>
  )
}
