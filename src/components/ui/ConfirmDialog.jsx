import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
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
//   danger       - marks the confirm button as destructive (data-danger). For now it looks like a
//                  normal outline button; Austin will add a real danger style to Button.jsx.
//
// Accessibility: role="dialog" + aria-modal tell screen readers it's a pop-up. The heading
// labels it. Focus moves to Cancel (the safe choice) when it opens, Tab and Shift+Tab always
// stay inside it, Escape cancels, and focus goes back to whatever opened it when it closes.
//
// The dialog is drawn straight into <body> (a "portal"), and while it's open the rest of the
// app (<div id="root">) is made `inert`: it can't be clicked, focused, or read by screen readers.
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

  // When it opens: remember what had focus, make the page behind inert, then focus Cancel.
  // When it closes: undo the inert, then put focus back where it was. (In that order, because
  // an inert element can't take focus.)
  useEffect(() => {
    if (!open) return
    const opener = document.activeElement
    // #root is where main.jsx draws the app. Tests may not have one, so we check first.
    const root = document.getElementById('root')
    const rootWasInert = root?.hasAttribute('inert') ?? false
    if (root) root.setAttribute('inert', '')
    cancelRef.current?.focus()
    return () => {
      if (root && !rootWasInert) root.removeAttribute('inert')
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [open])

  // Listen for keys on the whole document (not just the dialog), so Escape and Tab still work
  // even when focus has slipped onto <body>, for example after a click on the dark backdrop.
  // The listener is removed when the dialog closes or the component goes away.
  useEffect(() => {
    if (!open) return
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault()
        if (!busy) onCancel()
      } else if (event.key === 'Tab') {
        keepTabInside(event, dialogRef.current)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [open, busy, onCancel])

  // Disabling a focused button (while busy) drops focus to the page behind.
  // Pull it back onto the dialog so keyboard and screen reader users stay inside.
  useEffect(() => {
    const dialog = dialogRef.current
    if (open && dialog && !dialog.contains(document.activeElement)) dialog.focus()
  }, [open, busy])

  if (!open) return null

  return createPortal(
    <div style={BACKDROP_STYLE}>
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
          {/* TODO(Austin): danger button variant. Until then, `danger` only adds data-danger,
              and the button uses the shared outline style with no one-off colours. */}
          <Button
            variant="outline"
            onClick={onConfirm}
            disabled={busy || confirmDisabled}
            data-danger={danger ? 'true' : undefined}
          >
            {busy ? busyLabel : confirmLabel}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

// Things inside the dialog that Tab can land on (disabled ones are skipped).
const FOCUSABLE = [
  'button:not(:disabled)',
  'input:not(:disabled)',
  'select:not(:disabled)',
  'textarea:not(:disabled)',
  '[href]',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

// We ALWAYS handle Tab ourselves (preventDefault) and move focus by hand, so focus can never
// wander onto the page behind the dialog:
//   Tab       -> the next element, or back to the first one after the last
//   Shift+Tab -> the previous element, or round to the last one before the first
// If focus is somewhere else (the panel itself, or <body> after a backdrop click), Tab goes to
// the first element and Shift+Tab to the last. If nothing is enabled (busy), focus stays on the panel.
function keepTabInside(event, dialog) {
  event.preventDefault()
  if (!dialog) return
  const focusable = [...dialog.querySelectorAll(FOCUSABLE)]
  if (focusable.length === 0) {
    dialog.focus()
    return
  }
  const index = focusable.indexOf(document.activeElement)
  const last = focusable.length - 1
  let next
  if (event.shiftKey) next = index <= 0 ? last : index - 1
  else next = index === -1 || index === last ? 0 : index + 1
  focusable[next].focus()
}

// Layout-only inline styles, so this new component doesn't touch the shared stylesheet.
// The only colours come from the design tokens in src/index.css (no raw hex here).
const BACKDROP_STYLE = {
  position: 'fixed',
  inset: 0,
  zIndex: 1000,
  display: 'grid',
  placeItems: 'center',
  padding: 16,
  // 60% of the --bg-top token (black), so the page behind shows through dimmed.
  // TODO(Austin): an overlay/scrim token would be nicer here.
  background: 'color-mix(in srgb, var(--bg-top) 60%, transparent)',
}

const PANEL_STYLE = {
  width: '100%',
  maxWidth: 440,
  background: 'var(--bg-mid)',
}
