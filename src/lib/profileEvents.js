// SET-01: a tiny "broadcast" so that when Settings saves your profile, other parts of the page
// that show it (the profile picture in the top-right of the nav) update right away instead of
// waiting for a reload.
//
// It uses the browser's own event system: announceProfileUpdate() sends a named event on
// `window`, and onProfileUpdate() listens for it. Think of it as a small radio station inside
// the page: Settings broadcasts, the account menu tunes in.
const EVENT_NAME = 'huskyexchange:profile-updated'

// Tell every listener which profile fields just changed, e.g. { avatar_url: '…' }.
export function announceProfileUpdate(changes) {
  window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: changes }))
}

// Call `listener(changes)` whenever the profile is saved. Returns a function that stops
// listening; call it when your component goes away (a useEffect cleanup).
export function onProfileUpdate(listener) {
  function handle(event) {
    listener(event.detail)
  }
  window.addEventListener(EVENT_NAME, handle)
  return () => window.removeEventListener(EVENT_NAME, handle)
}
