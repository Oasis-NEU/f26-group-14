import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import useAsyncAction from '../lib/useAsyncAction'
import { formatPrice } from '../lib/formatPrice'
import PageShell from '../components/ui/PageShell'
import TopNav from '../components/ui/TopNav'
import ItemCard from '../components/ui/ItemCard'
import Button from '../components/ui/Button'
import Loader from '../components/ui/Loader'
import SellTabs from '../components/listings/SellTabs'
import { useSession } from '../lib/auth'

// My listings (/sell/listings): everything the signed-in user has posted, split
// into "For sale" and "Sold", with Edit and Mark sold / Relist under each card.
export default function MyListings() {
  // The signed-in user, from <AuthProvider> (AUTH-04). Only members reach this.
  const { session } = useSession()
  const userId = session.user.id
  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let ignore = false

    async function load() {
      const { data, error } = await supabase
        .from('listings')
        .select('id, title, price, photo_url, status, campus, meetup_location')
        .eq('seller_id', userId)
        .order('created_at', { ascending: false })

      if (ignore) return
      if (error) setError(error.message)
      else setListings(data)
      setLoading(false)
    }

    load()
    return () => {
      ignore = true
    }
  }, [userId])

  async function toggleSold(listing) {
    const newStatus = listing.status === 'sold' ? 'available' : 'sold'
    setError('')
    const { error } = await supabase.from('listings').update({ status: newStatus }).eq('id', listing.id)
    if (error) {
      setError(`Couldn't update "${listing.title}": ${error.message}`)
    } else {
      setListings((current) => current.map((l) => (l.id === listing.id ? { ...l, status: newStatus } : l)))
    }
  }

  const forSale = listings.filter((l) => l.status === 'available')
  const sold = listings.filter((l) => l.status === 'sold')

  return (
    <PageShell variant="deep">
      <TopNav />
      <div className="page-title-row">
        <h1 className="page-title">Sell Items</h1>
        <SellTabs />
      </div>

      {loading ? (
        <Loader label="Loading your listings" />
      ) : listings.length === 0 ? (
        <div className="state">
          {error ? (
            <p>Couldn't load your listings: {error}</p>
          ) : (
            <>
              <p style={{ marginBottom: 14 }}>You haven't listed anything yet.</p>
              <Button as={Link} to="/sell" variant="primary">Post your first listing</Button>
            </>
          )}
        </div>
      ) : (
        <>
          {error && <p className="form-message" role="alert">{error}</p>}
          <ListingGroup
            title="For sale"
            listings={forSale}
            empty="Nothing for sale right now."
            onToggleSold={toggleSold}
          />
          <ListingGroup
            title="Sold"
            listings={sold}
            empty="Nothing sold yet."
            onToggleSold={toggleSold}
          />
        </>
      )}
    </PageShell>
  )
}

function ListingGroup({ title, listings, empty, onToggleSold }) {
  return (
    <section>
      <h2 className="section-heading">
        {title} <span className="section-heading__count">{listings.length}</span>
      </h2>
      {listings.length === 0 ? (
        <p className="feed-status">{empty}</p>
      ) : (
        <div className="item-grid">
          {listings.map((listing) => (
            <MyListing key={listing.id} listing={listing} onToggleSold={onToggleSold} />
          ))}
        </div>
      )}
    </section>
  )
}

// One card with its Edit and Mark sold / Relist buttons. Each row has its own
// useAsyncAction, so marking one listing sold never locks (or unlocks) another,
// and the button label always shows the status the database last confirmed.
function MyListing({ listing, onToggleSold }) {
  const isSold = listing.status === 'sold'
  const [toggle, toggling] = useAsyncAction(() => onToggleSold(listing))

  return (
    <div className="my-listing">
      <ItemCard
        title={listing.title}
        price={formatPrice(listing.price)}
        description={`${listing.campus} · ${listing.meetup_location}`}
        photoUrl={listing.photo_url}
        to={`/listing/${listing.id}`}
        sold={isSold}
      />
      <div className="my-listing__actions">
        {!isSold && (
          <Button as={Link} to={`/listing/${listing.id}/edit`} variant="outline" size="sm">
            Edit
          </Button>
        )}
        <Button
          variant={isSold ? 'outline' : 'primary'}
          size="sm"
          pending={toggling}
          pendingLabel={isSold ? 'Relisting...' : 'Marking...'}
          onClick={toggle}
        >
          {isSold ? 'Relist' : 'Mark sold'}
        </Button>
      </div>
    </div>
  )
}
