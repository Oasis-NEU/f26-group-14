// SVG sun-and-mountains stand-in, in the Red Glass palette. Used when a
// listing or demo item has no real photo. The sun has a class so a card can
// make it bob on hover (see motion.css).
export default function PhotoPlaceholder() {
  return (
    <svg viewBox="0 0 160 160" width="100%" height="100%" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <rect width="160" height="160" fill="#ffe3e7" />
      <circle className="photo-sun" cx="108" cy="52" r="14" fill="#ffc857" />
      <path d="M0 160 L40 90 L72 125 L110 70 L160 140 L160 160 Z" fill="#b5334a" />
      <path d="M0 160 L30 110 L58 145 L92 95 L130 150 L160 125 L160 160 Z" fill="#e07a8a" opacity="0.9" />
    </svg>
  )
}
