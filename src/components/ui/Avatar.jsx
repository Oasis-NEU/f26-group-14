import DefaultAvatar from './DefaultAvatar'

// A round profile picture. If the user hasn't uploaded one, shows the default husky face.
//
//   url  - the picture (optional)
//   name - used for the alt text
//   seed - stable id that picks the default husky's coat; falls back to the name
//   size - width and height in pixels
export default function Avatar({ url, name, seed, size = 96 }) {
  const style = { width: size, height: size }

  if (url) {
    return <img className="avatar" src={url} alt={`${name}'s profile picture`} style={style} />
  }

  return (
    <div className="avatar avatar-placeholder" style={style} role="img" aria-label={`${name}'s profile picture`}>
      <DefaultAvatar seed={seed ?? name} />
    </div>
  )
}
