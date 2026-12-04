import DefaultAvatar from './DefaultAvatar'

// Circular profile avatar button used in the top-right of the nav.
// Falls back to the husky-face default when the user hasn't uploaded a picture.
//
//   url     - avatar image URL (optional)
//   seed    - stable id for the default husky's coat (optional, see DefaultAvatar)
//   onClick - optional click handler (clickable circle)
//   as      - render as a Link/anchor by passing a component
export default function ProfileIcon({ url, seed, onClick, as: Tag = 'button', ...rest }) {
  return (
    <Tag className="profile-circle" onClick={onClick} type={Tag === 'button' ? 'button' : undefined} {...rest}>
      {url ? (
        <img src={url} alt="Your profile" />
      ) : (
        <DefaultAvatar seed={seed} />
      )}
    </Tag>
  )
}
