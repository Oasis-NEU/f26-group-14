import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { HuskyPeeking, HuskyRunning } from './Husky'

// Coat colors a husky can have: shades of grey and red. The runner takes the next
// one on every page change; the peeking huskies fade through them on their own
// (see motion.css).
const COATS = ['#8f9aa8', '#d6203a', '#5d6674', '#e0536a', '#b8c0cc', '#9e0c24']

// Decorative huskies over the whole app. Costs almost nothing: three small
// SVGs, only `transform` animates (plus a tiny fill change on the coat), the
// layer never catches clicks, it pauses when the tab is hidden, and it is
// switched off entirely for people who prefer reduced motion.
//
//   - When the app first opens, three huskies jump up and down in the middle
//     of the screen as the glass doors slide open.
//   - After that, a husky runs across the bottom of the screen each time you go
//     to a new page, in a different coat every time, alternating direction.
//   - Two more peek up over the bottom edge now and then while you browse.
export default function HuskyLayer() {
  const { pathname } = useLocation()
  const [lastPath, setLastPath] = useState(pathname)
  const [run, setRun] = useState(0)
  const [paused, setPaused] = useState(false)

  // New page -> new run (and a new key, so the runner starts over).
  if (pathname !== lastPath) {
    setLastPath(pathname)
    setRun((r) => r + 1)
  }

  useEffect(() => {
    const onVisibility = () => setPaused(document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  return (
    <div className={paused ? 'husky-layer husky-layer--paused' : 'husky-layer'} aria-hidden="true">
      {run === 0 ? (
        <HuskyCheer />
      ) : (
        <HuskyRunner key={run} coat={COATS[run % COATS.length]} backwards={run % 2 === 1} />
      )}
      <div className="husky-peeker husky-peeker--a husky--shifting">
        <HuskyPeeking />
      </div>
      <div className="husky-peeker husky-peeker--b husky--shifting">
        <HuskyPeeking />
      </div>
    </div>
  )
}

// One husky running across the screen. Removes itself when it has left, so
// nothing keeps animating off-screen.
function HuskyRunner({ coat, backwards }) {
  const [done, setDone] = useState(false)
  if (done) return null

  return (
    <div
      className={backwards ? 'husky-runner husky-runner--back' : 'husky-runner'}
      style={{ '--coat': coat }}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setDone(true)
      }}
    >
      <div className="husky-runner__bob">
        <HuskyRunning />
      </div>
    </div>
  )
}

// The opening act: three huskies hop up and down in the middle of the screen
// while the doors slide open, then drop out of sight. Starts with the doors
// (the delay in motion.css lines up with the door beat) and removes itself
// when the last one has landed.
const CHEER_COATS = ['#8f9aa8', '#d6203a', '#5d6674']

function HuskyCheer() {
  const [done, setDone] = useState(false)
  if (done) return null

  return (
    <div className="husky-cheer">
      {CHEER_COATS.map((coat, i) => (
        <div
          key={coat}
          className="husky-cheer__dog"
          style={{ '--coat': coat, '--i': i }}
          onAnimationEnd={(event) => {
            // The last husky to finish ends the show.
            if (event.target === event.currentTarget && i === CHEER_COATS.length - 1) setDone(true)
          }}
        >
          <HuskyPeeking />
        </div>
      ))}
    </div>
  )
}
