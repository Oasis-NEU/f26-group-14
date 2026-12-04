// The filters button: a glass circle with sliders whose knobs are the brand red.
// It fills red while the filter panel is open, and a badge counts active filters.
// It only reports clicks; whatever panel it opens is the parent's business, so it
// can be used on its own.
//
//   open     - whether the panel it controls is open (styles it, sets aria-expanded)
//   count    - how many filters are active (badge; hidden at 0)
//   onClick  - called when it's pressed
//   controls - id of the panel it opens, for aria-controls
export default function FilterButton({ open = false, count = 0, onClick, controls }) {
  return (
    <button
      type="button"
      className={open ? 'filterbutton filterbutton--open' : 'filterbutton'}
      onClick={onClick}
      aria-label={count > 0 ? `Filters, ${count} active` : 'Filters'}
      aria-expanded={open}
      aria-controls={open ? controls : undefined}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <g stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <line x1="3" y1="6" x2="21" y2="6" />
          <line x1="3" y1="12" x2="21" y2="12" />
          <line x1="3" y1="18" x2="21" y2="18" />
        </g>
        <circle className="filterbutton__knob filterbutton__knob--1" cx="15" cy="6" r="2.6" />
        <circle className="filterbutton__knob filterbutton__knob--2" cx="8" cy="12" r="2.6" />
        <circle className="filterbutton__knob filterbutton__knob--3" cx="16" cy="18" r="2.6" />
      </svg>
      {count > 0 && (
        <span className="filterbutton__badge" aria-hidden="true">
          {count}
        </span>
      )}
    </button>
  )
}
