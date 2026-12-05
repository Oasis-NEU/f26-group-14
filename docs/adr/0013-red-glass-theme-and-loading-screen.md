# 0013. Use the "Red Glass" palette and a boot loading screen

- **Status:** Proposed
- **Date:** 2026-12-04
- **Owner:** Austin (decision and design). Written up by Sanket when he merged the work into `main`.
- **Related tasks:** DS-03, MOTION-02, MOTION-04. This updates the palette described in [ADR-0008](0008-design-system-and-styling.md) and adds to [ADR-0009](0009-motion-and-animation.md).

## Context

The first UI followed the prototype PNGs in `src/components/ui/`: frosted-glass panels on a navy-to-blue gradient. Austin's DS-03/MOTION branch ("UI Animated", 2026-11-18, pushed 2026-12-04) recolored it to Northeastern red and black and added motion. Austin's log asked for an ADR on two choices: the new palette, and a full-screen loading screen while the app checks who is signed in. Demo day is 2026-12-06, so the choice had to be small to merge and easy to undo.

## Options considered

1. **Keep the blue palette.** Nothing to merge, but it doesn't look like Northeastern, and Austin's design work would sit unused on a branch.
2. **Red Glass: same glass layout, new color tokens.** Only the custom properties in `src/index.css` and a few gradients in `App.css` change. Pages keep their classes, so nothing about how pages are built changes.
3. **A new layout as well as new colors.** More distinctive, but far too much to change and test two days before the demo.

For the first moment after the app opens:

1. **Show the page straight away.** A signed-in user briefly sees the guest Home page, then it switches.
2. **Cover the app until the session is known** (`LoadingScreen`: glass doors that slide open). There's no wrong-page flash, but every visit waits a little.

## Decision

Option 2 for the palette. The tokens in `src/index.css` are now red: `--brand` `#c8102e`, `--bg-red`, `--bg-rose`, rose-tinted `--glass-bg` and `--glass-border`. Motion timings are tokens too (`--dur-*`, `--ease-*`), and the animations live in `src/motion.css`.

Cover the app with `LoadingScreen` until `useSession()` stops loading. It stays up for at least 600 ms so it doesn't flash, and gives up after 5 s so a slow network never blocks the app. The routes render underneath as soon as the session is known.

## Consequences

- **Two tokens were renamed**: `--bg-blue` became `--bg-red`, and `--bg-sky` became `--bg-rose`. CSS written against the old names stops working without any error. The messaging styles were fixed when this merged (MSG-04 recolor commit). New CSS should use tokens, not raw colors, so the next palette change is one file.
- **Every animation sits behind `prefers-reduced-motion: no-preference`**, and the huskies and ripples switch off completely for reduced motion. That includes the floating sign-in card, the running and peeking huskies, the glass ripples, and the page cross-fades (View Transitions).
- **First paint waits at least 600 ms on every full page load.** If that feels slow, lower `BOOT_MIN_MS` in `src/App.jsx`.
- **Browser automation must not wait for the sign-in card or the Login button to hold still**, because both float continuously. Press Enter, or click with `force: true`.
- **Still open (DS-03):** a real mobile menu. For now, on phones the nav links sit on their own sideways-scrolling row.
