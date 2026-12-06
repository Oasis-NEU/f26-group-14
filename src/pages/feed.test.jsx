// FEED (DS-09): the Item Browser keeps its search and filters in the page address, so going
// back from a listing (or sharing the link) brings the same results back.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { renderWithSession } from '../test/renderWithSession'
import Feed from './feed'

const mock = vi.hoisted(() => ({ supabase: null }))
vi.mock('../lib/supabase', async () => {
  const { createSupabaseMock } = await import('../test/supabaseMock')
  mock.supabase = createSupabaseMock()
  return { supabase: mock.supabase }
})
vi.mock('../components/ui/ProfileMenu', () => ({ default: () => null }))

// Shows the current address, so tests can check what the page wrote to it.
function Address() {
  const location = useLocation()
  return <output data-testid="address">{location.pathname + location.search}</output>
}

function GoBack() {
  const navigate = useNavigate()
  return <button onClick={() => navigate(-1)}>Go back</button>
}

// The page before the feed is /start, so tests can check what Back does.
function renderFeed(url, session = null) {
  return renderWithSession(
    <MemoryRouter initialEntries={['/start', url]} initialIndex={1}>
      <Address />
      <GoBack />
      <Routes>
        <Route path="/start" element={null} />
        <Route path="/feed" element={<Feed />} />
      </Routes>
    </MemoryRouter>,
    { session },
  )
}

const address = () => new URL(screen.getByTestId('address').textContent, 'http://x').searchParams

// jsdom has no IntersectionObserver (the search bar uses one to pin itself under the nav).
class FakeIntersectionObserver {
  observe() {}
  disconnect() {}
}

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver)
  vi.clearAllMocks()
  mock.supabase.setResult({ data: [], error: null })
})

describe('Item Browser address', () => {
  it('starts from the search and filters in the address', async () => {
    renderFeed('/feed?q=lamp&campus=Boston&cat=Textbooks&cat=Furniture&pay=Venmo&min=5&max=40')

    expect(screen.getByRole('searchbox', { name: 'Search' })).toHaveValue('lamp')
    await waitFor(() => expect(mock.supabase.query.ilike).toHaveBeenCalledWith('title', '%lamp%'))
    expect(mock.supabase.query.eq).toHaveBeenCalledWith('campus', 'Boston')
    expect(mock.supabase.query.in).toHaveBeenCalledWith('category', ['Textbooks', 'Furniture'])
    expect(mock.supabase.query.overlaps).toHaveBeenCalledWith('payment_methods', ['Venmo'])
    expect(mock.supabase.query.gte).toHaveBeenCalledWith('price', 5)
    expect(mock.supabase.query.lte).toHaveBeenCalledWith('price', 40)
  })

  it('ignores values in the address that are not real options', async () => {
    renderFeed('/feed?campus=Atlantis&cat=Boats&pay=Bitcoin&min=abc')

    await waitFor(() => expect(mock.supabase.query.order).toHaveBeenCalled())
    expect(mock.supabase.query.eq).not.toHaveBeenCalledWith('campus', 'Atlantis')
    expect(mock.supabase.query.in).not.toHaveBeenCalled()
    expect(mock.supabase.query.overlaps).not.toHaveBeenCalled()
    expect(mock.supabase.query.gte).not.toHaveBeenCalled()
  })

  it('writes the search and filters to the address as they change', async () => {
    renderFeed('/feed')

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search' }), 'fridge')
    expect(address().get('q')).toBe('fridge')

    await userEvent.click(screen.getByRole('button', { name: /filters/i }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Textbooks' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Venmo' }))
    expect(address().getAll('cat')).toEqual(['Textbooks'])
    expect(address().getAll('pay')).toEqual(['Venmo'])
  })

  it('replaces the address instead of adding a history entry per keystroke', async () => {
    renderFeed('/feed')
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search' }), 'abc')
    expect(address().get('q')).toBe('abc')

    await userEvent.click(screen.getByRole('button', { name: 'Go back' }))
    expect(screen.getByTestId('address')).toHaveTextContent(/^\/start$/)
  })

  it('starts signed-in users on their profile campus when the address has none', async () => {
    // The profile lookup (.single()) finds a campus; the listings query still returns a list.
    mock.supabase.query.single.mockResolvedValueOnce({ data: { campus: 'Charlotte' }, error: null })
    renderFeed('/feed', { user: { id: 'u1' } })

    await waitFor(() => expect(address().get('campus')).toBe('Charlotte'))
  })

  it("keeps the address's campus choice, even All campuses, over the profile campus", async () => {
    // The profile lookup (.single()) finds a campus; the listings query still returns a list.
    mock.supabase.query.single.mockResolvedValueOnce({ data: { campus: 'Charlotte' }, error: null })
    renderFeed('/feed?campus=', { user: { id: 'u1' } })

    await waitFor(() => expect(mock.supabase.query.order).toHaveBeenCalled())
    expect(mock.supabase.from).not.toHaveBeenCalledWith('profiles')
    expect(address().get('campus')).toBe('')
  })
})
