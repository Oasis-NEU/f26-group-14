import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { movingOutWindow, pickHotDeals } from '../lib/hotDeals'
import { formatPrice } from '../lib/formatPrice'
import PageShell from '../components/ui/PageShell'
import TopBar from '../components/ui/TopBar'
import TopNav from '../components/ui/TopNav'
import GlassCard from '../components/ui/GlassCard'
import Button from '../components/ui/Button'
import Loader from '../components/ui/Loader'
import UserPill from '../components/ui/UserPill'
import ItemCard from '../components/ui/ItemCard'
import DemoOnboarding from '../components/auth/DemoOnboarding'
import { useSession } from '../lib/auth'


const RECENT_LISTINGS_TO_CHECK = 24
const HOT_DEALS_SHOWN = 3
const MOVING_OUT_SHOWN = 3

// The listing columns Home needs. Named on purpose (never '*'), see CLAUDE.md "Gotchas".
const LISTING_COLUMNS = 'id, title, price, photo_url, status, campus, meetup_location, created_at, gone_by'



export default function Home() {
  // Who is signed in (null for a guest), from <AuthProvider> (AUTH-04).
  const { session } = useSession()
  if (!session) {
    // `npm run demo` (scripts/demo.js) sets VITE_DEMO_MODE, so guests get a welcome plus a
    // sign-in form for the fake demo server. Real builds never set it.
    return import.meta.env.VITE_DEMO_MODE === 'true' ? <DemoOnboarding /> : <GuestLanding />
  }
  return <MemberHotDeals session={session} />
}

function GuestLanding() {
  return (
    <PageShell variant="hero" decorated>
      <TopBar />
      <GlassCard variant="hero">
        <div className="hero-copy">
          <h1 className="hero-title">
            <span className="hero-title__light">Husky</span>Exchange
          </h1>
          <p className="hero-eyebrow">Buy and sell dorm essentials</p>
          <div className="hero-actions">
            <Button as={Link} to="/signup" variant="primary" size="lg">
              Get started
            </Button>
            <Button as={Link} to="/feed" variant="outline" size="lg">
              Browse
            </Button>
          </div>
        </div>
      </GlassCard>
    </PageShell>
  )
}

// Turns a 'YYYY-MM-DD' date from the database into short text like "Dec 5".
// We build the Date from its parts so it stays on that calendar day in every time zone.
function formatShortDate(dateString) {
  const [year, month, day] = dateString.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

// HOME-02: the signed-in home page.
// 1. Look up the user's campus in their profile.
// 2. Show the newest listings from that campus (or from every campus if none is set).
// 3. Show a "Moving out soon" strip: listings from the same campus that are gone within 14 days.
function MemberHotDeals({ session }) {
  const userId = session?.user?.id

  const [campus, setCampus] = useState(null) // null means "no campus set": show every campus
  const [avatarUrl, setAvatarUrl] = useState(null) // your profile picture, for the Hello pill
  const [profileName, setProfileName] = useState(null) // your first name from your profile
  const [deals, setDeals] = useState([])
  const [movingOut, setMovingOut] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Who to greet. The profile is where Settings saves your name, so it comes first. The sign-up
  // metadata can be missing (accounts made in the dashboard) or out of date (renamed in Settings).
  // The start of your email is only a last resort, once we know the profile has no name.
  const username =
    profileName ||
    session?.user?.user_metadata?.first_name ||
    (!loading && session?.user?.email?.split('@')[0]) ||
    'there'

  useEffect(() => {
    let ignore = false

    async function loadHome() {
      // Step 1: the user's campus. maybeSingle() gives data = null (not an error) if the
      // profile row doesn't exist yet, so a brand-new user just sees every campus.
      const profile = await supabase
        .from('profiles')
        .select('first_name, campus, avatar_url')
        .eq('id', userId)
        .maybeSingle()
      if (ignore) return
      if (profile.error) {
        setError(profile.error.message)
        setLoading(false)
        return
      }
      const userCampus = profile.data?.campus || null

      // Step 2: the newest available listings.
      let dealsQuery = supabase
        .from('listings')
        .select(LISTING_COLUMNS)
        .eq('status', 'available')
      // Only add the campus filter when the user has one (the same idea as feed.jsx).
      if (userCampus) dealsQuery = dealsQuery.eq('campus', userCampus)
      dealsQuery = dealsQuery.order('created_at', { ascending: false }).limit(RECENT_LISTINGS_TO_CHECK)

      // Step 3: listings leaving soon. gone_by is the last day the seller can hand it over.
      const { from, to } = movingOutWindow(new Date())
      let movingQuery = supabase
        .from('listings')
        .select(LISTING_COLUMNS)
        .eq('status', 'available')
      if (userCampus) movingQuery = movingQuery.eq('campus', userCampus)
      movingQuery = movingQuery
        .gte('gone_by', from)
        .lte('gone_by', to)
        .order('gone_by', { ascending: true }) // soonest first
        .limit(MOVING_OUT_SHOWN)

      // Run both listing queries at the same time and wait for both.
      const [dealsResult, movingResult] = await Promise.all([dealsQuery, movingQuery])
      if (ignore) return

      setCampus(userCampus)
      setAvatarUrl(profile.data?.avatar_url || null)
      setProfileName(profile.data?.first_name || null)
      if (dealsResult.error) {
        setError(dealsResult.error.message)
      } else {
        setDeals(pickHotDeals(dealsResult.data, HOT_DEALS_SHOWN))
      }
      // The strip is a bonus: if it fails we just don't show it, the main list still works.
      setMovingOut(movingResult.error ? [] : movingResult.data)
      setLoading(false)
    }

    loadHome()
    return () => {
      ignore = true
    }
  }, [userId])

  return (
    <PageShell variant="hero" decorated>
      <TopNav />

      <GlassCard variant="hero">
        <div className="hotdeals-greeting">
          <UserPill username={username.toUpperCase()} avatarUrl={avatarUrl} />
        </div>
        <div className="hero-copy">
          <h1 className="hero-title">
            Hot<span className="hero-title__light">Deals</span>
          </h1>
          <p className="hero-eyebrow" style={{ marginTop: 20, marginBottom: 6 }}>
            Not sure where to start?
          </p>
          <p className="hero-eyebrow" style={{ margin: 0 }}>
            Here are some of our current offerings:
          </p>
          <div className="hero-actions">
            <Button as={Link} to="/feed" variant="primary">
              Browse all items
            </Button>
          </div>
        </div>
      </GlassCard>

      {loading ? (
        <Loader label="Loading deals" />
      ) : error ? (
        <p className="state">Couldn't load deals: {error}</p>
      ) : (
        <>
          <section>
            <h2 className="section-heading">
              {campus ? `New at ${campus}` : 'New across all campuses'}
            </h2>
            {!campus && (
              <p className="state" style={{ padding: 0, textAlign: 'left' }}>
                Showing all campuses. <Link to="/settings">Set your campus in Settings</Link>
              </p>
            )}
            {deals.length === 0 ? (
              <div className="state">
                <p style={{ marginBottom: 14 }}>
                  {campus ? `Nothing for sale at ${campus} yet. Be the first!` : 'Nothing for sale yet. Be the first!'}
                </p>
                <Button as={Link} to="/sell" variant="primary">Sell an item</Button>
              </div>
            ) : (
              <div className="hotdeals-grid" style={{ marginTop: 0 }}>
                {deals.map((listing) => (
                  <ItemCard
                    key={listing.id}
                    title={listing.title}
                    price={formatPrice(listing.price)}
                    description={`${listing.campus} · ${listing.meetup_location}`}
                    photoUrl={listing.photo_url}
                    to={`/listing/${listing.id}`}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Only shown when something is actually leaving soon. */}
          {movingOut.length > 0 && (
            <section>
              <h2 className="section-heading">Moving out soon</h2>
              <div className="hotdeals-grid" style={{ marginTop: 0 }}>
                {movingOut.map((listing) => (
                  <ItemCard
                    key={listing.id}
                    title={listing.title}
                    price={formatPrice(listing.price)}
                    description={`${listing.campus} · Gone by ${formatShortDate(listing.gone_by)}`}
                    photoUrl={listing.photo_url}
                    to={`/listing/${listing.id}`}
                  />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </PageShell>
  )
}
