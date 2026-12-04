// HOME-01 and HOME-02: the Home page (testing.md, the HOME-01/02 row).
//   Signed out (HOME-01): shows the sign-in CTA. Guests should always have an obvious way to
//     sign in, sign up, or just browse.
//   Signed in (HOME-02): shows recent listings from the user's campus, an empty state when there
//     are none, and a "Moving out soon" strip.
//
// Home talks to Supabase directly (there's no src/lib/listings.js yet, DATA-08), so this file
// uses the shared fake Supabase from src/test/supabaseMock.js, like settings.test.jsx does.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderWithSession } from '../test/renderWithSession'
import { MemoryRouter } from 'react-router-dom'
import Home from './home'

const mock = vi.hoisted(() => ({ supabase: null }))
vi.mock('../lib/supabase', async () => {
  const { createSupabaseMock } = await import('../test/supabaseMock')
  mock.supabase = createSupabaseMock()
  return { supabase: mock.supabase }
})

// The signed-in nav (TopNav) has an account menu that runs its own profiles query.
// These tests only check Home's own queries, so swap the menu for an empty stand-in.
vi.mock('../components/ui/ProfileMenu', () => ({ default: () => null }))

function renderAsGuest() {
  renderWithSession(
    <MemoryRouter>
      <Home />
    </MemoryRouter>,
    { session: null },
  )
}

describe('Home, signed out, in demo mode (npm run demo)', () => {
  // VITE_DEMO_MODE is set by scripts/demo.js. Normal builds never set it.
  afterEach(() => vi.unstubAllEnvs())

  it('shows the demo onboarding instead of the landing page', () => {
    vi.stubEnv('VITE_DEMO_MODE', 'true')
    renderAsGuest()
    expect(screen.getByRole('button', { name: 'Sign in to the demo' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Get started' })).not.toBeInTheDocument()
  })

  it('shows the normal landing page when demo mode is off', () => {
    vi.stubEnv('VITE_DEMO_MODE', '')
    renderAsGuest()
    expect(screen.getByRole('link', { name: 'Get started' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sign in to the demo' })).not.toBeInTheDocument()
  })
})

describe('Home, signed out (HOME-01)', () => {
  it('shows the HuskyExchange hero and tagline', () => {
    renderAsGuest()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('HuskyExchange')
    expect(screen.getByText('Buy and sell dorm essentials')).toBeInTheDocument()
  })

  it('shows the sign-in call to action in the top bar', () => {
    renderAsGuest()
    const signIn = within(document.querySelector('.topbar')).getByRole('link')
    expect(signIn).toHaveTextContent('Login')
    expect(signIn).toHaveAttribute('href', '/signin')
  })

  it('offers "Get started" (sign up) and "Browse" (the feed)', () => {
    renderAsGuest()
    expect(screen.getByRole('link', { name: 'Get started' })).toHaveAttribute('href', '/signup')
    expect(screen.getByRole('link', { name: 'Browse' })).toHaveAttribute('href', '/feed')
  })

  it('does not run any database query for a guest', () => {
    vi.clearAllMocks()
    renderAsGuest()
    expect(mock.supabase.from).not.toHaveBeenCalled()
  })
})

// ---------------------------------------------------------------------------------------------
// Signed in (HOME-02)
// ---------------------------------------------------------------------------------------------

const USER_ID = 'user-123'
const session = {
  user: { id: USER_ID, email: 'paws@northeastern.edu', user_metadata: { first_name: 'Paws' } },
}

function listing(id, title, extra = {}) {
  return {
    id,
    title,
    price: 10,
    photo_url: null,
    status: 'available',
    campus: 'Boston',
    meetup_location: 'Snell Library',
    created_at: '2026-12-01T12:00:00Z',
    gone_by: null,
    ...extra,
  }
}

// Home runs three queries: first the profile (ends in .maybeSingle()), then the hot deals and
// the moving-out strip (both are awaited directly, which calls the fake query's .then()).
//   setProfile(...)       - what the profile lookup returns
//   setListings(a, b)     - what the hot-deals query (a) and the moving-out query (b) return
function setProfile(result) {
  mock.supabase.query.maybeSingle.mockResolvedValueOnce(result)
}
function setListings(hotDeals, movingOut = { data: [], error: null }) {
  const queue = [hotDeals, movingOut]
  mock.supabase.query.then = (resolve, reject) =>
    Promise.resolve(queue.length > 1 ? queue.shift() : queue[0]).then(resolve, reject)
}

function renderAsMember(user = session) {
  renderWithSession(
    <MemoryRouter>
      <Home />
    </MemoryRouter>,
    { session: user },
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  // Freeze "today" so the moving-out window is predictable. Only Date is faked, so the
  // promises and timers that Testing Library relies on still run normally.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 2, 10, 0)) // 2 December 2026, 10:00 local time
})

afterEach(() => {
  vi.useRealTimers()
})

describe('Home, signed in (HOME-02)', () => {
  it("loads the user's campus and only asks for listings from that campus", async () => {
    setProfile({ data: { campus: 'Boston' }, error: null })
    setListings({ data: [listing(1, 'Desk lamp')], error: null })
    renderAsMember()
    await screen.findByText('Desk lamp')

    // The profile lookup: named columns only, for this user.
    expect(mock.supabase.from).toHaveBeenCalledWith('profiles')
    expect(mock.supabase.query.select).toHaveBeenCalledWith('first_name, campus, avatar_url')
    expect(mock.supabase.query.eq).toHaveBeenCalledWith('id', USER_ID)
    // The listings queries are filtered to the campus.
    expect(mock.supabase.from).toHaveBeenCalledWith('listings')
    expect(mock.supabase.query.eq).toHaveBeenCalledWith('campus', 'Boston')
  })

  it("shows the user's profile picture in the Hello pill", async () => {
    setProfile({ data: { campus: 'Boston', avatar_url: 'https://cdn.example/me.png' }, error: null })
    setListings({ data: [listing(1, 'Desk lamp')], error: null })
    renderAsMember()
    await screen.findByText('Desk lamp')

    expect(document.querySelector('.user-pill img')).toHaveAttribute('src', 'https://cdn.example/me.png')
  })

  it('shows the recent listings under a heading naming the campus', async () => {
    setProfile({ data: { campus: 'Boston' }, error: null })
    setListings({
      data: [listing(1, 'Desk lamp'), listing(2, 'Mini fridge'), listing(3, 'Bean bag')],
      error: null,
    })
    renderAsMember()

    expect(await screen.findByRole('heading', { name: 'New at Boston' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Desk lamp/ })).toHaveAttribute('href', '/listing/1')
    expect(screen.getByText('Mini fridge')).toBeInTheDocument()
    expect(screen.getByText('Bean bag')).toBeInTheDocument()
    // With a campus set there's no "all campuses" note.
    expect(screen.queryByText(/Showing all campuses/)).not.toBeInTheDocument()
  })

  it('shows an empty state for the campus when nothing is for sale there', async () => {
    setProfile({ data: { campus: 'Oakland' }, error: null })
    setListings({ data: [], error: null })
    renderAsMember()

    expect(await screen.findByText('Nothing for sale at Oakland yet. Be the first!')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sell an item' })).toHaveAttribute('href', '/sell')
  })

  it('falls back to all campuses, and says so, when the profile has no campus', async () => {
    setProfile({ data: { campus: null }, error: null })
    setListings({ data: [listing(1, 'Desk lamp')], error: null })
    renderAsMember()
    await screen.findByText('Desk lamp')

    expect(screen.getByText(/Showing all campuses/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Set your campus in Settings' })).toHaveAttribute(
      'href',
      '/settings',
    )
    // No campus filter at all.
    expect(mock.supabase.query.eq).not.toHaveBeenCalledWith('campus', expect.anything())
  })

  it('shows an error and skips the listings when the profile cannot be loaded', async () => {
    setProfile({ data: null, error: { message: 'network down' } })
    setListings({ data: [listing(1, 'Desk lamp')], error: null })
    renderAsMember()

    expect(await screen.findByText("Couldn't load deals: network down")).toBeInTheDocument()
    expect(mock.supabase.from).not.toHaveBeenCalledWith('listings')
    expect(screen.queryByText('Desk lamp')).not.toBeInTheDocument()
  })

  it('shows the "Moving out soon" strip: same campus, gone within 14 days, soonest first', async () => {
    setProfile({ data: { campus: 'Boston' }, error: null })
    setListings(
      { data: [listing(1, 'Desk lamp')], error: null },
      {
        data: [
          listing(7, 'Rug', { gone_by: '2026-12-05' }),
          listing(8, 'Microwave', { gone_by: '2026-12-12' }),
        ],
        error: null,
      },
    )
    renderAsMember()

    const heading = await screen.findByRole('heading', { name: 'Moving out soon' })
    const strip = heading.closest('section')
    expect(within(strip).getByRole('link', { name: /Rug/ })).toHaveAttribute('href', '/listing/7')
    expect(within(strip).getByText('Microwave')).toBeInTheDocument()
    // The listing's leave-by date is shown so buyers know how long they have.
    expect(within(strip).getByText(/Gone by Dec 5/)).toBeInTheDocument()

    // The query: from today (2 Dec) to 14 days later (16 Dec), soonest first.
    expect(mock.supabase.query.gte).toHaveBeenCalledWith('gone_by', '2026-12-02')
    expect(mock.supabase.query.lte).toHaveBeenCalledWith('gone_by', '2026-12-16')
    expect(mock.supabase.query.order).toHaveBeenCalledWith('gone_by', { ascending: true })
  })

  it('hides the "Moving out soon" strip when nothing is leaving soon', async () => {
    setProfile({ data: { campus: 'Boston' }, error: null })
    setListings({ data: [listing(1, 'Desk lamp')], error: null }, { data: [], error: null })
    renderAsMember()
    await screen.findByText('Desk lamp')

    expect(mock.supabase.query.gte).toHaveBeenCalledWith('gone_by', '2026-12-02')
    expect(screen.queryByRole('heading', { name: 'Moving out soon' })).not.toBeInTheDocument()
  })

  it('greets the user by the first name in their profile, not the start of their email', async () => {
    // Accounts made in the Supabase dashboard have no first name in their sign-in metadata.
    setProfile({ data: { first_name: 'Paws', campus: 'Boston' }, error: null })
    setListings({ data: [], error: null })
    renderAsMember({ user: { id: USER_ID, email: 'paws.husky@northeastern.edu', user_metadata: {} } })

    expect(await screen.findByText('Hello PAWS')).toBeInTheDocument()
    expect(screen.queryByText(/PAWS\.HUSKY/)).not.toBeInTheDocument()
  })

  it('uses the name saved in Settings over the one given at sign-up', async () => {
    // Settings only updates profiles, so the sign-up metadata can be out of date.
    setProfile({ data: { first_name: 'Paws', campus: 'Boston' }, error: null })
    setListings({ data: [], error: null })
    renderAsMember({ user: { id: USER_ID, email: 'p@northeastern.edu', user_metadata: { first_name: 'Old' } } })

    expect(await screen.findByText('Hello PAWS')).toBeInTheDocument()
    expect(screen.queryByText('Hello OLD')).not.toBeInTheDocument()
  })

  it('greets the user as "there" when there is no first name and no email', async () => {
    setProfile({ data: { campus: 'Boston' }, error: null })
    setListings({ data: [], error: null })
    renderAsMember({ user: { id: USER_ID } })
    await screen.findByText(/Nothing for sale/)

    expect(screen.getByText('Hello THERE')).toBeInTheDocument()
    expect(screen.queryByText(/username/i)).not.toBeInTheDocument()
  })

  it('links to the full feed with a "Browse all items" button', async () => {
    setProfile({ data: { campus: 'Boston' }, error: null })
    setListings({ data: [], error: null })
    renderAsMember()
    await screen.findByText(/Nothing for sale/)

    expect(screen.getByRole('link', { name: 'Browse all items' })).toHaveAttribute('href', '/feed')
  })
})
