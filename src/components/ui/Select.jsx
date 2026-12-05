import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const TYPEAHEAD_MS = 700 // how long a pause ends a typed search
const PANEL_MAX_HEIGHT = 280
const PANEL_GAP = 6
const PAGE_STEP = 8

// A dropdown that replaces the browser's native <select>, styled like the
// profile menu. It follows the standard "select-only combobox" pattern, so it
// keeps everything a native select does for keyboards and screen readers:
//
//   - Enter, Space, or Arrow Down/Up open it. Arrow keys, Home, End and
//     Page Up/Down move through the options; Enter or Space picks one.
//   - Typing jumps to the option that starts with what you typed ("bo" finds
//     Boston), like a native select. Type the same letter again to cycle.
//   - Escape closes it and keeps focus on the button. Tab closes it.
//   - Clicking an option picks it; clicking outside closes it.
//
// The list is drawn in a portal on <body> with fixed positioning, so a glass
// card with overflow: hidden can never clip it. It opens upward when there is
// no room below, and follows the button if the page scrolls.
//
//   label       - text above the button (optional but recommended)
//   value       - the selected option's value ('' means nothing chosen)
//   onChange    - called with the new value (a string), not an event
//   options     - array of strings, or of { value, label }
//   placeholder - shown on the button while value is '' (and no emptyLabel)
//   emptyLabel  - adds a first option that sets the value back to '' (for
//                 example "All campuses"), and is shown while it's chosen
//   disabled    - greys it out and ignores input
//   help        - small hint text under the button
//   className   - extra class on the wrapper
export default function Select({
  label,
  value,
  onChange,
  options,
  placeholder = 'Select...',
  emptyLabel,
  disabled = false,
  help,
  className = '',
}) {
  const id = useId()
  const labelId = `${id}-label`
  const buttonId = `${id}-button`
  const listId = `${id}-list`
  const optionId = (index) => `${id}-option-${index}`

  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const buttonRef = useRef(null)
  const panelRef = useRef(null)
  const typed = useRef({ text: '', timer: 0 })

  const items = useMemo(() => {
    const list = options.map((option) => (typeof option === 'string' ? { value: option, label: option } : option))
    return emptyLabel === undefined ? list : [{ value: '', label: emptyLabel }, ...list]
  }, [options, emptyLabel])

  const selectedIndex = items.findIndex((item) => item.value === value)
  const isOpen = open && !disabled
  const isPlaceholder = value === '' && emptyLabel === undefined
  const shownLabel = selectedIndex >= 0 ? items[selectedIndex].label : value || placeholder

  function openList(startIndex = Math.max(selectedIndex, 0)) {
    if (disabled || items.length === 0) return
    setActiveIndex(startIndex)
    setOpen(true)
  }

  function closeList(returnFocus) {
    setOpen(false)
    if (returnFocus) buttonRef.current?.focus()
  }

  function choose(index) {
    const item = items[index]
    // Like a native <select>: re-picking the current option is not a change. (The Sell form
    // clears the meetup spot on every campus change.)
    if (item && item.value !== value) onChange(item.value)
    closeList(true)
  }

  // Place the list under the button (or above it when there's no room), sized to
  // the button's width. Written straight to the element's style, not to state,
  // so following the button while you scroll costs no re-renders.
  useLayoutEffect(() => {
    if (!isOpen) return

    function place() {
      const panel = panelRef.current
      const button = buttonRef.current
      if (!panel || !button) return
      const rect = button.getBoundingClientRect()
      const below = window.innerHeight - rect.bottom - PANEL_GAP - 8
      const above = rect.top - PANEL_GAP - 8
      const flip = below < 200 && above > below

      panel.style.left = `${rect.left}px`
      panel.style.width = `${rect.width}px`
      panel.style.maxHeight = `${Math.max(120, Math.min(PANEL_MAX_HEIGHT, flip ? above : below))}px`
      panel.style.top = flip ? 'auto' : `${rect.bottom + PANEL_GAP}px`
      panel.style.bottom = flip ? `${window.innerHeight - rect.top + PANEL_GAP}px` : 'auto'
      panel.style.transformOrigin = flip ? 'bottom center' : 'top center'
    }

    place()
    window.addEventListener('scroll', place, true) // true: also when an inner box scrolls
    window.addEventListener('resize', place)
    return () => {
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
    }
  }, [isOpen])

  // Close on a click anywhere outside the button and the list.
  useEffect(() => {
    if (!isOpen) return

    function handlePointerDown(event) {
      if (buttonRef.current?.contains(event.target) || panelRef.current?.contains(event.target)) return
      setOpen(false)
    }

    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [isOpen])

  // Keep the highlighted option in view when arrowing through a long list. Scrolls
  // the list itself, never the page.
  useEffect(() => {
    const panel = panelRef.current
    const option = panel?.children[activeIndex]
    if (!isOpen || !panel || !option) return
    const top = option.offsetTop
    const bottom = top + option.offsetHeight
    if (top < panel.scrollTop) panel.scrollTop = top - 6
    else if (bottom > panel.scrollTop + panel.clientHeight) panel.scrollTop = bottom - panel.clientHeight + 6
  }, [isOpen, activeIndex])

  useEffect(() => {
    const state = typed.current
    return () => clearTimeout(state.timer)
  }, [])

  // Typed letters build up a search ("b", "bo", "bos") until you pause.
  function typeAhead(character) {
    const state = typed.current
    clearTimeout(state.timer)
    state.text += character.toLowerCase()
    state.timer = setTimeout(() => {
      state.text = ''
    }, TYPEAHEAD_MS)

    const from = isOpen ? activeIndex : Math.max(selectedIndex, 0)
    // One letter moves on to the next match (so repeating a letter cycles);
    // a longer search starts from where you are.
    const start = state.text.length === 1 ? from + 1 : from
    for (let step = 0; step < items.length; step += 1) {
      const index = (start + step) % items.length
      if (items[index].label.toLowerCase().startsWith(state.text)) {
        if (isOpen) setActiveIndex(index)
        else openList(index)
        return
      }
    }
  }

  function handleKeyDown(event) {
    if (disabled) return
    const last = items.length - 1

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        if (isOpen) setActiveIndex((index) => Math.min(last, index + 1))
        else openList()
        break
      case 'ArrowUp':
        event.preventDefault()
        if (isOpen) setActiveIndex((index) => Math.max(0, index - 1))
        else openList()
        break
      case 'PageDown':
        if (!isOpen) break
        event.preventDefault()
        setActiveIndex((index) => Math.min(last, index + PAGE_STEP))
        break
      case 'PageUp':
        if (!isOpen) break
        event.preventDefault()
        setActiveIndex((index) => Math.max(0, index - PAGE_STEP))
        break
      case 'Home':
        if (!isOpen) break
        event.preventDefault()
        setActiveIndex(0)
        break
      case 'End':
        if (!isOpen) break
        event.preventDefault()
        setActiveIndex(last)
        break
      case 'Enter':
        event.preventDefault()
        if (isOpen) choose(activeIndex)
        else openList()
        break
      case ' ':
        event.preventDefault() // also stops the page scrolling
        if (typed.current.text) typeAhead(' ') // a space inside a search like "cash app"
        else if (isOpen) choose(activeIndex)
        else openList()
        break
      case 'Escape':
        if (!isOpen) break
        event.preventDefault()
        closeList(true)
        break
      case 'Tab':
        setOpen(false)
        break
      default:
        if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
          event.preventDefault()
          typeAhead(event.key)
        }
    }
  }

  const buttonClasses = ['select__button']
  if (isOpen) buttonClasses.push('select__button--open')
  if (isPlaceholder) buttonClasses.push('select__button--placeholder')

  return (
    <div className={className ? `select ${className}` : 'select'}>
      {label && (
        <label id={labelId} htmlFor={buttonId} className="select__label">
          {label}
        </label>
      )}

      <button
        ref={buttonRef}
        id={buttonId}
        type="button"
        role="combobox"
        className={buttonClasses.join(' ')}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listId : undefined}
        aria-activedescendant={isOpen ? optionId(activeIndex) : undefined}
        aria-labelledby={label ? `${labelId} ${buttonId}` : undefined}
        onClick={() => (isOpen ? closeList(false) : openList())}
        onKeyDown={handleKeyDown}
        onKeyUp={(event) => {
          // A button "clicks" when Space is released; we already handled Space on keydown.
          if (event.key === ' ') event.preventDefault()
        }}
      >
        <span className="select__value">{shownLabel}</span>
        <svg className="select__chevron" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2 4.5 6 8.5 10 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {help && <small className="form-help">{help}</small>}

      {isOpen &&
        createPortal(
          <div
            ref={panelRef}
            id={listId}
            role="listbox"
            aria-labelledby={label ? labelId : undefined}
            className="select__panel"
            onMouseDown={(event) => event.preventDefault()} // keep focus on the button
          >
            {items.map((item, index) => (
              <div
                key={item.value || 'none'}
                id={optionId(index)}
                role="option"
                aria-selected={index === selectedIndex}
                data-active={index === activeIndex || undefined}
                className="select__option"
                onPointerEnter={() => setActiveIndex(index)}
                onClick={() => choose(index)}
              >
                <span>{item.label}</span>
                {index === selectedIndex && (
                  <svg className="select__check" viewBox="0 0 14 14" aria-hidden="true">
                    <path d="M2.5 7.5 5.5 10.5 11.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </div>
            ))}
          </div>,
          document.body,
        )}
    </div>
  )
}
