// The glass search input: a magnifier and a text box. Fully controlled, and it
// knows nothing about filters, so it can be used on its own anywhere.
//
//   value       - current query string
//   onChange    - called with the new query string
//   placeholder - hint text
//   label       - accessible name for the input (it has no visible label)
export default function SearchField({ value = '', onChange = () => {}, placeholder = '', label = 'Search' }) {
  return (
    <div className="searchfield">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <line x1="20" y1="20" x2="16.5" y2="16.5" />
      </svg>
      <input
        type="search"
        className="searchfield__input"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}
