import { useEffect, useRef, useState } from 'react'
import SearchField from './SearchField'
import FilterButton from './FilterButton'

// The search-and-filter bar for a browse page, as one object that floats.
//
// It sits in the page like normal. Once you scroll far enough that it would leave
// the top of the screen, it pins itself just under the nav (frosted, full width)
// so you can change the search or the filters from anywhere in a long list. The
// page title above it is ordinary page content: it scrolls away, and nothing
// stands in for it while the bar is pinned, so only the controls remain.
//
// The two controls inside are separate components (SearchField and FilterButton)
// that each work alone; this just lays them out and does the floating. The filter
// panel itself is passed in as children, so it opens inside the floating bar and
// stays reachable too.
//
//   search          - the search text
//   onSearchChange  - called with the new search text
//   searchPlaceholder - hint text for the search field
//   filtersOpen     - whether the filter panel is open
//   filterCount     - number of active filters (badge on the button)
//   onFilterToggle  - called when the filter button is pressed
//   filtersId       - id of the filter panel (for aria-controls)
//   children        - the filter panel, rendered under the row when open
export default function SearchFilterBar({
  search,
  onSearchChange,
  searchPlaceholder,
  filtersOpen,
  filterCount,
  onFilterToggle,
  filtersId,
  children,
}) {
  const sentinelRef = useRef(null)
  const [stuck, setStuck] = useState(false)

  // A zero-height marker sits just above the bar. When it has scrolled up under the
  // nav, the bar is pinned. (An observer, so nothing runs on every scroll event.)
  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel) return
    const navHeight = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--topnav-h'), 10) || 56

    const observer = new IntersectionObserver(
      ([entry]) => setStuck(!entry.isIntersecting && entry.boundingClientRect.top < navHeight),
      { rootMargin: `-${navHeight}px 0px 0px 0px`, threshold: 0 },
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [])

  return (
    <>
      <div ref={sentinelRef} className="searchdock__sentinel" aria-hidden="true" />
      <div className={stuck ? 'searchdock searchdock--stuck' : 'searchdock'}>
        <div className="searchdock__row">
          <SearchField value={search} onChange={onSearchChange} placeholder={searchPlaceholder} />
          <FilterButton open={filtersOpen} count={filterCount} onClick={onFilterToggle} controls={filtersId} />
        </div>
        {children}
      </div>
    </>
  )
}
