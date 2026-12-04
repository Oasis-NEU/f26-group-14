// Two small husky illustrations, drawn as inline SVG so they cost no image
// requests and can be recolored and animated with CSS (see motion.css).
//
// The parts that change color are marked `husky__coat`. Their fill comes from
// the CSS variable --coat, or is cycled through the husky coat colors by the
// `.husky--shifting` class. Everything else (face mask, paws, eyes) stays put.

const OUTLINE = { stroke: 'rgba(0, 0, 0, 0.28)', strokeWidth: 1.2, strokeLinejoin: 'round' }

// Side view, facing right, with legs and a tail that animate while it runs.
export function HuskyRunning() {
  return (
    <svg className="husky husky--run" viewBox="0 0 120 80" aria-hidden="true" focusable="false">
      {/* tail */}
      <path className="husky__coat husky__tail" d="M26 40 C8 40 2 24 12 14 C12 26 20 32 30 36 Z" {...OUTLINE} />
      {/* far legs, behind the body */}
      <g className="husky__leg husky__leg--b" style={{ transformOrigin: '36px 50px' }}>
        <rect className="husky__coat" x="32" y="50" width="9" height="22" rx="4.5" {...OUTLINE} />
        <rect x="31" y="66" width="11" height="7" rx="3.5" fill="#fff" />
      </g>
      <g className="husky__leg husky__leg--a" style={{ transformOrigin: '72px 50px' }}>
        <rect className="husky__coat" x="68" y="50" width="9" height="22" rx="4.5" {...OUTLINE} />
        <rect x="67" y="66" width="11" height="7" rx="3.5" fill="#fff" />
      </g>
      {/* body and chest */}
      <ellipse className="husky__coat" cx="54" cy="42" rx="31" ry="16" {...OUTLINE} />
      <ellipse cx="64" cy="50" rx="22" ry="8" fill="#fff" />
      {/* near legs */}
      <g className="husky__leg husky__leg--a" style={{ transformOrigin: '44px 50px' }}>
        <rect className="husky__coat" x="40" y="50" width="9" height="22" rx="4.5" {...OUTLINE} />
        <rect x="39" y="66" width="11" height="7" rx="3.5" fill="#fff" />
      </g>
      <g className="husky__leg husky__leg--b" style={{ transformOrigin: '80px 50px' }}>
        <rect className="husky__coat" x="76" y="50" width="9" height="22" rx="4.5" {...OUTLINE} />
        <rect x="75" y="66" width="11" height="7" rx="3.5" fill="#fff" />
      </g>
      {/* head */}
      <g className="husky__head">
        <path className="husky__coat" d="M80 22 L81 3 L93 15 Z" {...OUTLINE} />
        <path d="M83 17 L83.5 8 L89 14 Z" fill="#f4a3b4" />
        <circle className="husky__coat" cx="90" cy="30" r="15" {...OUTLINE} />
        <ellipse cx="100" cy="36" rx="10" ry="8" fill="#fff" />
        <circle cx="94" cy="27" r="3.2" fill="#5ec0ff" />
        <circle cx="94.6" cy="27" r="1.5" fill="#0b1220" />
        <circle cx="108" cy="33" r="3" fill="#0b1220" />
        <path d="M100 41 Q103 49 106 41 Z" fill="#f4a3b4" />
      </g>
    </svg>
  )
}

// Front view of a husky's head and paws, for peeking over the bottom edge.
export function HuskyPeeking() {
  return (
    <svg className="husky husky--peek" viewBox="0 0 100 92" aria-hidden="true" focusable="false">
      <path className="husky__coat" d="M16 38 L21 4 L44 24 Z" {...OUTLINE} />
      <path className="husky__coat" d="M84 38 L79 4 L56 24 Z" {...OUTLINE} />
      <path d="M23 30 L25 12 L37 24 Z" fill="#f4a3b4" />
      <path d="M77 30 L75 12 L63 24 Z" fill="#f4a3b4" />
      <ellipse className="husky__coat" cx="50" cy="54" rx="37" ry="33" {...OUTLINE} />
      {/* white face mask */}
      <path d="M50 38 C41 47 22 49 22 63 C22 81 38 88 50 88 C62 88 78 81 78 63 C78 49 59 47 50 38 Z" fill="#fff" />
      {/* eyes */}
      <circle cx="37" cy="53" r="5.2" fill="#5ec0ff" />
      <circle cx="63" cy="53" r="5.2" fill="#5ec0ff" />
      <circle cx="37" cy="53" r="2.4" fill="#0b1220" />
      <circle cx="63" cy="53" r="2.4" fill="#0b1220" />
      <circle cx="38" cy="51.6" r="0.9" fill="#fff" />
      <circle cx="64" cy="51.6" r="0.9" fill="#fff" />
      {/* nose, mouth, tongue */}
      <ellipse cx="50" cy="68" rx="6.5" ry="4.6" fill="#0b1220" />
      <path d="M47 79 Q50 92 53 79 Z" fill="#f4a3b4" />
      <path d="M50 72 L50 77 M43 77 Q50 83 57 77" fill="none" stroke="#0b1220" strokeWidth="1.6" strokeLinecap="round" />
      {/* paws on the edge */}
      <ellipse cx="26" cy="91" rx="13" ry="7" fill="#fff" stroke="rgba(0,0,0,0.2)" />
      <ellipse cx="74" cy="91" rx="13" ry="7" fill="#fff" stroke="rgba(0,0,0,0.2)" />
    </svg>
  )
}
