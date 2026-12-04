// The "avatar + HELLO {USERNAME}" pill from screen 2.png.
// Pure presentation: the parent passes a name (or defaults to the hardcoded
// placeholder) and an optional avatar URL.
//
//   username  - display name; falls back to '{USERNAME}' placeholder from the mock
//   avatarUrl - optional profile image
import DefaultAvatar from './DefaultAvatar'

export default function UserPill({ username = '{USERNAME}', avatarUrl }) {
  return (
    <div className="user-pill">
      <span className="user-pill__avatar">
        {avatarUrl ? (
          <img src={avatarUrl} alt="" />
        ) : (
          <DefaultAvatar seed={username} />
        )}
      </span>
      <span className="user-pill__label">Hello {username}</span>
    </div>
  )
}
