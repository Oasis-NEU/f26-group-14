// Small inline loading indicator: three bouncing dots and a label. Use it in
// place of a "Loading..." paragraph while a page waits for its data. For the
// full-screen version shown when the app first opens, see LoadingScreen.
//
//   label - what is loading, e.g. "Loading deals". Read out by screen readers.
export default function Loader({ label = 'Loading' }) {
  return (
    <div className="loader" role="status" aria-live="polite">
      <span className="loader__dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span className="loader__label">{label}</span>
    </div>
  )
}
