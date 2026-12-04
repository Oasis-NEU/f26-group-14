// The picture shown when someone hasn't uploaded one: a glass husky face, drawn
// like the frosted glass huskies on the glass windows (see App.css): translucent
// fill, white edges and a highlight, with a little color showing through. Each
// person gets a tint (a shade of grey or red) picked from their `seed`, so it
// stays the same every time and differs from person to person.
//
// It only draws the picture. The glass circle behind it, and the size, come from
// the wrapper (.profile-circle, .avatar, .user-pill__avatar), which also clips it.
//
//   seed - anything stable about the person, ideally their user id. Without one,
//          the tint is the first grey.
const COATS = ['#8f9aa8', '#d6203a', '#5d6674', '#e0536a', '#b8c0cc', '#9e0c24']
const EDGE = { stroke: '#fff', strokeOpacity: 0.7, strokeWidth: 1.6, strokeLinejoin: 'round' }

function pickCoat(seed) {
  let hash = 0
  for (const character of String(seed ?? '')) hash = (hash * 31 + character.charCodeAt(0)) >>> 0
  return COATS[hash % COATS.length]
}

export default function DefaultAvatar({ seed }) {
  const coat = pickCoat(seed)

  return (
    <svg className="default-avatar" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      {/* the head sits low, so the chin is cropped by the circle, like peeking in */}
      <g transform="translate(8 16) scale(0.84)">
        {/* ears */}
        <path d="M16 38 L21 4 L44 24 Z" fill={coat} fillOpacity="0.62" {...EDGE} />
        <path d="M84 38 L79 4 L56 24 Z" fill={coat} fillOpacity="0.62" {...EDGE} />
        <path d="M23 30 L25 12 L37 24 Z" fill="#fff" fillOpacity="0.4" />
        <path d="M77 30 L75 12 L63 24 Z" fill="#fff" fillOpacity="0.4" />
        {/* head, with a soft sheen across the top */}
        <ellipse cx="50" cy="54" rx="37" ry="33" fill={coat} fillOpacity="0.6" {...EDGE} />
        <ellipse cx="38" cy="38" rx="24" ry="13" fill="#fff" fillOpacity="0.16" />
        {/* face mask */}
        <path
          d="M50 38 C41 47 22 49 22 63 C22 81 38 88 50 88 C62 88 78 81 78 63 C78 49 59 47 50 38 Z"
          fill="#fff"
          fillOpacity="0.55"
          {...EDGE}
          strokeOpacity="0.5"
        />
        {/* the glint along the top of the head */}
        <path d="M25 41 Q50 13 75 41" fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="2.6" strokeLinecap="round" />
        {/* eyes, nose, mouth */}
        <circle cx="37" cy="53" r="5.4" fill="#cfeeff" />
        <circle cx="63" cy="53" r="5.4" fill="#cfeeff" />
        <circle cx="37" cy="53" r="2.5" fill="#2a0a12" fillOpacity="0.8" />
        <circle cx="63" cy="53" r="2.5" fill="#2a0a12" fillOpacity="0.8" />
        <circle cx="38" cy="51.5" r="1" fill="#fff" />
        <circle cx="64" cy="51.5" r="1" fill="#fff" />
        <ellipse cx="50" cy="68" rx="6.8" ry="4.8" fill="#2a0a12" fillOpacity="0.75" />
        <path d="M50 72 L50 77 M43 77 Q50 83 57 77" fill="none" stroke="#2a0a12" strokeOpacity="0.65" strokeWidth="1.8" strokeLinecap="round" />
      </g>
    </svg>
  )
}
