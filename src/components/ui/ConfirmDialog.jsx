import { useEffect, useId, useRef } from 'react'
import Button from './Button'

// A small "Are you sure?" pop-up (a modal dialog). Added for SET-05 (delete account) because
// src/components/ui/ had no Modal yet. Austin: feel free to restyle or replace it with the
// DS-04 Modal later; the props are the part the pages rely on.
//
//   open         - show it or not
//   title        - the heading (also the dialog's accessible name)
//   children     - the explanation text
//   confirmLabel - text on the confirm button, e.g. "Delete my account"
//   busyLabel    - text on the confirm button while busy (default "Working...")
//   onConfirm    - called when the confirm button is clicked
//   onCancel     - called on Cancel or Escape
//   busy         - true while the action runs; both buttons are disabled
//   confirmDisabled - true to disable only the confirm button (e.g. until a required field is filled)
//   error        - an error message to show inside the dialog
//   danger       - give the confirm button a red "this is destructive" look
//
// Accessibility: role="dialog" + aria-modal tell screen readers it's a pop-up. The heading
// labels it. Focus moves to Cancel (the safe choice) when it opens, Tab stays inside it,
// Escape cancels, and focus goes back to whatever opened it when it closes.
export default function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel = 'Confirm',
  busyLabel = 'Working...',
  onConfirm,
  onCancel,
  busy = false,
  confirmDisabled = false,
  error = '',
  danger = false,
}) {
  const titleId = useId()
  const dialogRef = useRef(null)
  const cancelRef = useRef(null)

  // When it opens: remember what had focus, then focus Cancel.
  // When it closes: put focus back where it was.
  useEffect(() => {
    if (!open) return
    const opener = document.activeElement
    cancelRef.current?.focus()
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [open])

  // Disabling a focused button (while busy) drops focus to the page behind.
  // Pull it back onto the dialog so keyboard and screen reader users stay inside.
  useEffect(() => {
    const dialog = dialogRef.current
    if (open && dialog && !dialog.contains(document.activeElement)) dialog.focus()
  }, [open, busy])

  if (!open) return null

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      event.stopPropagation()
      if (!busy) onCancel()
      return
    }
    if (event.key === 'Tab') keepTabInside(event, dialogRef.current)
  }

  return (
    <div style={BACKDROP_STYLE} onKeyDown={handleKeyDown}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="glass glass--card"
        style={PANEL_STYLE}
      >
        <h2 id={titleId} className="section-heading" style={{ margin: '0 0 12px' }}>{title}</h2>
        {children}

        {error && <p role="alert" className="form-message" style={{ marginTop: 12 }}>{error}</p>}

        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', flexWrap: 'wrap', marginTop: 20 }}>
          <Button ref={cancelRef} variant="ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button variant="outline" onClick={onConfirm} disabled={busy || confirmDisabled} style={danger ? DANGER_STYLE : undefined}>
            {busy ? busyLabel : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}

// Tab from the last button wraps to the first, and Shift+Tab from the first wraps to the last,
// so keyboard focus can't wander onto the page hidden behind the dialog.
function keepTabInside(event, dialog) {
  const focusable = dialog.querySelectorAll('button:not(:disabled), [href], input:not(:disabled), select, textarea')
  if (focusable.length === 0) return
  const first = focusable[0]
  const last = focusable[focusable.length - 1]
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

// Inline styles (not App.css) so this new component doesn't touch the shared stylesheet.
const BACKDROP_STYLE = {
  position: 'fixed',
  inset: 0,
  zIndex: 1000,
  display: 'grid',
  placeItems: 'center',
  padding: 16,
  background: 'rgba(0, 0, 0, 0.6)',
}

const PANEL_STYLE = {
  width: '100%',
  maxWidth: 440,
  background: 'var(--bg-mid)',
}

// A red outline for actions that destroy data.
const DANGER_STYLE = {
  borderColor: '#ff8a8a',
  color: '#ffb3b3',
}
