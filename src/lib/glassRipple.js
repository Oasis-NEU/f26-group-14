// Cursor ripples on the glass windows.
//
// While the pointer moves over a glass window (a .glass panel, a .form-card, or
// an .item-card), two things happen inside that window only:
//   - a soft colored glow follows the pointer, and
//   - every so often a ring ripples out from the pointer's position.
// Pressing or tapping drops one bigger ripple. The color drifts through
// rose, red and coral as you move. Nothing outside the window you're over
// changes, and nothing happens at all for people who prefer reduced motion.
//
// How it stays cheap:
//   - ONE passive listener on the document, not one per window.
//   - Work happens at most once per animation frame (pointer moves are batched).
//   - The glow only moves with `transform`; ripples only animate `transform` and
//     `opacity` (see motion.css).
//   - At most MAX_RIPPLES rings per window at a time, and each one removes
//     itself when its animation ends.
//   - A window gets its overlay element the first time you touch it, not up front.
//   - Touch scrolling never spawns ripples (only a tap does).
//
// Returns a function that stops it all, for use as an effect cleanup.

const HOSTS = '.glass, .form-card, .item-card'
const MAX_RIPPLES = 6
const MIN_TRAVEL_PX = 36 // how far the pointer must move before the next ring
const MIN_GAP_MS = 90 // and how long since the last one
const HUE_START = 345 // rose
const HUE_SPAN = 50 // ...drifting through red to coral (345 -> 395, i.e. 35), and back

export default function startGlassRipple() {
  // Browsers without matchMedia (and the jsdom test browser) get no ripples.
  if (typeof window.matchMedia !== 'function') return () => {}
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const overlays = new WeakMap() // window element -> { layer, glow }

  let current = null // the window the pointer is over
  let frame = 0
  let pending = null // latest pointer position waiting for the next frame
  let phase = 0 // grows as you move; the hue is a smooth back-and-forth of it
  let lastSpawn = { host: null, x: 0, y: 0, time: 0 }

  // Rose <-> coral, easing at both ends so it never jumps.
  function currentHue() {
    return (HUE_START + HUE_SPAN * (0.5 - 0.5 * Math.cos(phase))) % 360
  }

  function overlayFor(host) {
    let overlay = overlays.get(host)
    if (overlay) return overlay

    const layer = document.createElement('span')
    layer.className = 'ripple-layer'
    layer.setAttribute('aria-hidden', 'true')
    const glow = document.createElement('span')
    glow.className = 'ripple-glow'
    layer.appendChild(glow)
    host.appendChild(layer)

    overlay = { layer, glow }
    overlays.set(host, overlay)
    return overlay
  }

  function hideGlow(host) {
    overlays.get(host)?.layer.classList.remove('ripple-layer--on')
  }

  function spawn(host, x, y, big) {
    const { layer } = overlayFor(host)
    if (layer.querySelectorAll('.ripple').length >= MAX_RIPPLES) return

    const ring = document.createElement('span')
    ring.className = big ? 'ripple ripple--tap' : 'ripple'
    ring.style.left = `${x}px`
    ring.style.top = `${y}px`
    ring.style.setProperty('--rh', currentHue().toFixed(1))
    ring.addEventListener('animationend', () => ring.remove(), { once: true })
    layer.appendChild(ring)
  }

  // Pointer position relative to the window's padding box (what the overlay fills).
  function localPoint(host, clientX, clientY) {
    const rect = host.getBoundingClientRect()
    return { x: clientX - rect.left - host.clientLeft, y: clientY - rect.top - host.clientTop }
  }

  function flush() {
    frame = 0
    if (!pending) return
    const { host, clientX, clientY } = pending
    pending = null
    if (!host.isConnected) return

    const { x, y } = localPoint(host, clientX, clientY)
    const { layer, glow } = overlayFor(host)
    glow.style.transform = `translate3d(${x}px, ${y}px, 0)`
    layer.style.setProperty('--rh', currentHue().toFixed(1))
    layer.classList.add('ripple-layer--on')

    const now = performance.now()
    const sameHost = lastSpawn.host === host
    const travelled = sameHost ? Math.hypot(x - lastSpawn.x, y - lastSpawn.y) : Infinity
    if (travelled >= MIN_TRAVEL_PX && now - lastSpawn.time >= MIN_GAP_MS) {
      if (sameHost) phase += travelled * 0.012 // color drifts as you move
      spawn(host, x, y, false)
      lastSpawn = { host, x, y, time: now }
    }
  }

  function onMove(event) {
    if (reduceMotion.matches || event.pointerType === 'touch') return
    const host = event.target instanceof Element ? event.target.closest(HOSTS) : null

    if (host !== current) {
      if (current) hideGlow(current)
      current = host
    }
    if (!host) return

    pending = { host, clientX: event.clientX, clientY: event.clientY }
    if (!frame) frame = requestAnimationFrame(flush)
  }

  function onOut(event) {
    if (!current) return
    const into = event.relatedTarget
    if (into instanceof Node && current.contains(into)) return
    hideGlow(current)
    current = null
  }

  function onDown(event) {
    if (reduceMotion.matches) return
    const host = event.target instanceof Element ? event.target.closest(HOSTS) : null
    if (!host) return
    const { x, y } = localPoint(host, event.clientX, event.clientY)
    phase += 0.6
    spawn(host, x, y, true)
  }

  document.addEventListener('pointermove', onMove, { passive: true })
  document.addEventListener('pointerout', onOut, { passive: true })
  document.addEventListener('pointerdown', onDown, { passive: true })

  return () => {
    document.removeEventListener('pointermove', onMove)
    document.removeEventListener('pointerout', onOut)
    document.removeEventListener('pointerdown', onDown)
    if (frame) cancelAnimationFrame(frame)
    document.querySelectorAll('.ripple-layer').forEach((layer) => layer.remove())
  }
}
