// Picks which listings the HotDeals page shows.
//   listings - recent available listings, newest first. Each has id, title, price, created_at, ...
//   count    - how many to return
// Returns a new array of at most `count` listings and never changes the one passed in.
// For now that's simply the newest ones.
export function pickHotDeals(listings, count) {
  return listings.slice(0, count)
}

// How many days ahead the "Moving out soon" strip on Home looks (HOME-02).
export const MOVING_OUT_DAYS = 14

// Turns a Date into 'YYYY-MM-DD' using the user's LOCAL calendar day.
// (toISOString() would use UTC, which is already "tomorrow" on a Boston evening.)
function toDateString(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0') // getMonth() is 0-based
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// The date range for the "Moving out soon" strip: listings whose gone_by date is between
// today and `days` days from today, both included.
//   today - the current date (passed in so tests can choose the day)
//   days  - how far ahead to look
// Returns { from, to } as 'YYYY-MM-DD' strings, ready for .gte() / .lte() on a date column.
export function movingOutWindow(today = new Date(), days = MOVING_OUT_DAYS) {
  const end = new Date(today)
  end.setDate(end.getDate() + days) // setDate rolls over into the next month or year for us
  return { from: toDateString(today), to: toDateString(end) }
}
