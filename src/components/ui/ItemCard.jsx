import { Link } from 'react-router-dom'
import PhotoPlaceholder from './PhotoPlaceholder'

// Marketplace card used across Hot Deals, Item Browser, Orders, and Profile.
// Photo first, with the price on a hanging tag over its corner, then the title
// and caption. Pure presentation: the parent passes plain data, not a Supabase
// row. When `to` is omitted the card still renders (useful for hardcoded demo
// items).
//
//   title       - item title text (e.g. "Mini fridge")
//   price       - optional price text (e.g. "$25"), shown on the tag
//   description - optional caption under the title
//   photoUrl    - optional image URL; falls back to the placeholder
//   to          - optional router path; omit to render a static card
//   sold        - stamp the photo with "Sold"
//   state       - optional router state for the link (e.g. where "Back" should say it goes)
export default function ItemCard({ title, price, description, photoUrl, to, sold = false, state }) {
  const Inner = (
    <>
      <div className="item-card__media">
        <div className="item-card__photo">
          {photoUrl ? <img src={photoUrl} alt={title} /> : <PhotoPlaceholder />}
        </div>
        {price && (
          <span className="item-card__tag">
            <span>{price}</span>
          </span>
        )}
        {sold && <span className="item-card__sold">Sold</span>}
      </div>
      <div className="item-card__body">
        <div className="item-card__title">{title}</div>
        {description && <div className="item-card__meta">{description}</div>}
      </div>
    </>
  )

  if (to) {
    return (
      <Link to={to} state={state} className="item-card">
        {Inner}
      </Link>
    )
  }
  return <div className="item-card">{Inner}</div>
}
