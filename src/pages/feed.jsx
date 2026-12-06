import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { CATEGORIES, PAYMENT_METHODS, CAMPUS_NAMES } from '../lib/listingOptions'
import { formatPrice } from '../lib/formatPrice'
import { toSearchPattern } from '../lib/search'
import PageShell from '../components/ui/PageShell'
import TopNav from '../components/ui/TopNav'
import SearchFilterBar from '../components/ui/SearchFilterBar'
import ItemCard from '../components/ui/ItemCard'
import ChipFilter from '../components/ui/ChipFilter'
import Select from '../components/ui/Select'
import Loader from '../components/ui/Loader'
import PriceRangeFilter from '../components/listings/PriceRangeFilter'
import { useSession } from '../lib/auth'

const FILTER_DELAY_MS = 300 // wait until the user pauses before asking the database again

// Item Browser (screen 3.png): top nav, "Item browser" heading, search bar with the
// filter-sliders button, and a grid of item cards.
//
// Every listing for sale, newest first. The title search and the filter panel (campus,
// category, price, payment method) both run in the database query. The filter logic is
// Sanket's original feed (b920cde); the panel hidden behind the sliders button and the
// title search follow Zane's ui-canva-restyle branch.
// Open to guests. Filters start empty ("show everything"), except that logged-in users
// who set a campus in their profile start out seeing their own campus.
//
// The search and filters live in the page address (/feed?q=lamp&campus=Boston&cat=Textbooks
// &pay=Venmo&min=5&max=40), so going back from a listing, reloading, or sharing the link
// brings the same results back (DS-09). Changes replace the address instead of adding a
// history entry, so Back still leaves the page in one step.
export default function Feed() {
  // Who is signed in (null for a guest), from <AuthProvider> (AUTH-04).
  const { session } = useSession()
  const [searchParams, setSearchParams] = useSearchParams()
  const { search, campus, categories, paymentMethods, minPrice, maxPrice } = readFilters(searchParams)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Change one filter in the address. `value` is a string or a list; '' or [] removes it.
  // (Campus is the exception: '' is kept as "campus=", meaning the user chose All campuses,
  // so their profile campus isn't put back.)
  function setFilter(key, value) {
    setSearchParams(
      (params) => {
        const next = new URLSearchParams(params)
        next.delete(key)
        const values = Array.isArray(value) ? value : [value]
        for (const v of values) if (v !== '' || key === 'campus') next.append(key, v)
        return next
      },
      { replace: true },
    )
  }

  // If the user is logged in and has a campus in their profile, start the campus filter on it,
  // unless the address already says which campus (coming back to the page, or a shared link).
  const userId = session?.user.id
  const campusInAddress = searchParams.has('campus')
  useEffect(() => {
    if (!userId || campusInAddress) return
    let ignore = false

    async function loadProfileCampus() {
      const { data } = await supabase.from('profiles').select('campus').eq('id', userId).single()
      if (ignore || !data?.campus) return
      setSearchParams(
        (params) => {
          if (params.has('campus')) return params // the user picked one while this loaded
          const next = new URLSearchParams(params)
          next.set('campus', data.campus)
          return next
        },
        { replace: true },
      )
    }

    loadProfileCampus()
    return () => {
      ignore = true
    }
    // Runs once per user: after the first pick the address has a campus, so it won't run again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId])

  // Re-run the search whenever the search text or a filter changes.
  useEffect(() => {
    let ignore = false

    // Typing, dragging the slider, or typing a price changes things many times a second.
    // Waiting a moment means we only ask the database once the user pauses.
    const timer = setTimeout(async () => {
      // Only ask for columns guests are allowed to see (no seller_email).
      // "seller:profiles(first_name)" also fetches each seller's first name from their profile.
      let query = supabase
        .from('listings')
        .select('id, title, price, photo_url, status, campus, meetup_location, seller:profiles(first_name)')
        .eq('status', 'available')

      // Add only the filters the user has actually set.
      const searchPattern = toSearchPattern(search)
      if (searchPattern !== '') query = query.ilike('title', searchPattern)
      if (campus !== '') query = query.eq('campus', campus)
      if (categories.length > 0) query = query.in('category', categories)
      if (paymentMethods.length > 0) query = query.overlaps('payment_methods', paymentMethods)
      if (minPrice !== '') query = query.gte('price', Number(minPrice))
      if (maxPrice !== '') query = query.lte('price', Number(maxPrice))

      const { data, error } = await query.order('created_at', { ascending: false })

      if (ignore) return
      if (error) {
        setError(error.message)
      } else {
        setError('')
        setListings(data)
      }
      setLoading(false)
    }, FILTER_DELAY_MS)

    return () => {
      ignore = true
      clearTimeout(timer)
    }
    // The lists are rebuilt on every render, so compare them by content.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, campus, categories.join('|'), paymentMethods.join('|'), minPrice, maxPrice])

  function clearFilters() {
    // Keep "campus=" so clearing means All campuses, not the profile campus again.
    setSearchParams(new URLSearchParams({ campus: '' }), { replace: true })
  }

  const activeFilterCount =
    (campus !== '' ? 1 : 0) +
    categories.length + paymentMethods.length + (minPrice !== '' ? 1 : 0) + (maxPrice !== '' ? 1 : 0)
  const minAboveMax = minPrice !== '' && maxPrice !== '' && Number(minPrice) > Number(maxPrice)
  const isSearching = search.trim() !== ''

  
  const results = (
    <section>
      {loading ? (
        <Loader label="Loading listings" />
      ) : error ? (
        <p className="form-message">Couldn't load listings: {error}</p>
      ) : listings.length === 0 ? (
        activeFilterCount > 0 || isSearching ? (
          <p className="feed-status">
            No listings match your search.{' '}
            <button type="button" className="btn btn--ghost btn--sm" onClick={clearFilters}>
              Clear search and filters
            </button>
          </p>
        ) : (
          <p className="feed-status">Nothing for sale yet. Be the first to post something!</p>
        )
      ) : (
        <>
          <p className="feed-status">
            {listings.length} {listings.length === 1 ? 'listing' : 'listings'}
          </p>
          <div className="item-grid">
            {listings.map((listing) => (
              <ItemCard
                key={listing.id}
                title={listing.title}
                price={formatPrice(listing.price)}
                description={`${listing.campus} · ${listing.meetup_location}`}
                photoUrl={listing.photo_url}
                to={`/listing/${listing.id}`}
                state={{ backTo: 'Item Browser' }}
              />
            ))}
          </div>
        </>
      )}
    </section>
  )

  return (
    <PageShell variant="gradient">
      <TopNav />

      <h1 className="page-title">Item browser</h1>

      <SearchFilterBar
        search={search}
        onSearchChange={(value) => setFilter('q', value)}
        searchPlaceholder="Search for a mini fridge, textbook, lamp..."
        filtersOpen={filtersOpen}
        filterCount={activeFilterCount}
        onFilterToggle={() => setFiltersOpen(!filtersOpen)}
        filtersId="feed-filters"
      >
        {/* The filters open as a wide panel above the results, so the grid below keeps its full width. */}
        {filtersOpen && (
          <div id="feed-filters" className="feed-filters">
            <div className="feed-filters__header">
              <h2 className="feed-filters__heading">
                Filters{activeFilterCount > 0 && ` (${activeFilterCount})`}
              </h2>
              {activeFilterCount > 0 && (
                <button type="button" className="btn btn--outline btn--sm" onClick={clearFilters}>
                  Clear filters
                </button>
              )}
            </div>

            <Select
              className="campus-filter"
              label="Campus"
              value={campus}
              onChange={(value) => setFilter('campus', value)}
              options={CAMPUS_NAMES}
              emptyLabel="All campuses"
            />

            <div>
              <PriceRangeFilter
                minPrice={minPrice}
                maxPrice={maxPrice}
                onMinChange={(value) => setFilter('min', value)}
                onMaxChange={(value) => setFilter('max', value)}
              />
              {minAboveMax && <p className="form-message">Min price is higher than max price.</p>}
            </div>

            <ChipFilter
              legend="Accepts"
              options={PAYMENT_METHODS}
              selected={paymentMethods}
              onChange={(value) => setFilter('pay', value)}
            />

            <div className="feed-filters__wide">
              <ChipFilter legend="Category" options={CATEGORIES} selected={categories} onChange={(value) => setFilter('cat', value)} />
            </div>
          </div>
        )}
      </SearchFilterBar>

      {results}
    </PageShell>
  )
}

// The search and filters from the address. Anything that isn't a real option (an old link,
// a typo, a made-up value) is dropped, so it can't reach the query.
function readFilters(params) {
  const price = (key) => {
    const value = params.get(key) ?? ''
    return /^\d+(\.\d{0,2})?$/.test(value) ? value : ''
  }
  const campus = params.get('campus') ?? ''
  return {
    search: params.get('q') ?? '',
    campus: CAMPUS_NAMES.includes(campus) ? campus : '',
    categories: params.getAll('cat').filter((c) => CATEGORIES.includes(c)),
    paymentMethods: params.getAll('pay').filter((p) => PAYMENT_METHODS.includes(p)),
    minPrice: price('min'),
    maxPrice: price('max'),
  }
}
