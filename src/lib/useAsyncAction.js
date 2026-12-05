import { useCallback, useRef, useState } from 'react'

// Ties a button to the backend request it starts, in both directions:
//
//   click  -> request:  run() starts the action, and ignores any further click
//                       until it finishes. The guard is a ref, so it works
//                       even for a second click that lands before React has
//                       re-rendered (disabled={state} alone can't promise that).
//   request -> button:  `pending` is true exactly while the request is in
//                       flight. Feed it to <Button pending={pending}> and the
//                       button disables itself and shows the busy state.
//
// pending always goes back to false, even if the action throws, so a failed
// request can't leave a button stuck.
//
//   const [save, saving] = useAsyncAction(async () => { await supabase... })
//   <Button pending={saving} pendingLabel="Saving..." onClick={save}>Save</Button>
//
// For several buttons that must lock together (e.g. Mark sold + Delete), use
// one runner and pass each button's work in:
//
//   const [runAction, working] = useAsyncAction((work) => work())
//   <Button pending={working} onClick={() => runAction(toggleSold)}>
//
// run() resolves to whatever the action returns, or undefined if it was
// ignored because another call was still running.
export default function useAsyncAction(action) {
  const [pending, setPending] = useState(false)
  const inFlight = useRef(false)

  const run = useCallback(
    async (...args) => {
      if (inFlight.current) return undefined
      inFlight.current = true
      setPending(true)
      try {
        return await action(...args)
      } finally {
        inFlight.current = false
        setPending(false)
      }
    },
    [action],
  )

  return [run, pending]
}
