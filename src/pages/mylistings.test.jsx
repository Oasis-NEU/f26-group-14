// DS-03: tests for Austin's My listings page (/sell/listings).
// It must load only the signed-in user's own listings, by named columns (never select('*')),
// and show a friendly message when there's nothing yet or the query fails.
// Mark sold / Relist is SELL-03's behaviour, so we check it calls update with the right status.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithSession } from '../test/renderWithSession'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import MyListings from './mylistings'

const mock = vi.hoisted(() => ({ supabase: null }))
vi.mock('../lib/supabase', async () => {
  const { createSupabaseMock } = await import('../test/supabaseMock')
  mock.supabase = createSupabaseMock()
  return { supabase: mock.supabase }
})

// The nav's account menu runs its own profiles query. These tests are about the page's
// listings query only, so swap the menu for an empty stand-in.
vi.mock('../components/ui/ProfileMenu', () => ({ default: () => null }))

const USER_ID = 'user-123'
const session = { user: { id: USER_ID, email: 'husky@northeastern.edu' } }

const lamp = {
  id: 1, title: 'IKEA desk lamp', price: 12, photo_url: null, status: 'available',
  campus: 'Boston', meetup_location: 'Snell Library',
}
const textbook = {
  id: 2, title: 'Calculus textbook', price: 30, photo_url: null, status: 'sold',
  campus: 'Boston', meetup_location: 'Curry Student Center',
}

function renderPage() {
  renderWithSession(
    <MemoryRouter initialEntries={['/sell/listings']}>
      <MyListings />
    </MemoryRouter>,
    { session: session },
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('My listings (/sell/listings)', () => {
  it("loads only the user's own listings, by named columns", async () => {
    mock.supabase.setResult({ data: [lamp, textbook], error: null })
    renderPage()

    expect(await screen.findByText('IKEA desk lamp')).toBeInTheDocument()
    expect(screen.getByText('Calculus textbook')).toBeInTheDocument()

    expect(mock.supabase.from).toHaveBeenCalledWith('listings')
    expect(mock.supabase.query.eq).toHaveBeenCalledWith('seller_id', USER_ID)
    const columns = mock.supabase.query.select.mock.calls[0][0]
    expect(columns).not.toContain('*')
    // seller_email is never needed here, and guests are never allowed to read it.
    expect(columns).not.toContain('seller_email')
    for (const column of ['id', 'title', 'price', 'status']) {
      expect(columns).toContain(column)
    }
  })

  it('splits listings into For sale and Sold', async () => {
    mock.supabase.setResult({ data: [lamp, textbook], error: null })
    renderPage()

    await screen.findByText('IKEA desk lamp')
    expect(screen.getByRole('heading', { name: /For sale/ })).toHaveTextContent('1')
    expect(screen.getByRole('heading', { name: /Sold/ })).toHaveTextContent('1')
    // Available listings can be marked sold; sold ones can be relisted.
    expect(screen.getByRole('button', { name: 'Mark sold' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Relist' })).toBeInTheDocument()
  })

  it('shows an empty state with a link to post a listing', async () => {
    mock.supabase.setResult({ data: [], error: null })
    renderPage()

    expect(await screen.findByText("You haven't listed anything yet.")).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Post your first listing' })).toHaveAttribute('href', '/sell')
  })

  it('shows the error if the listings fail to load', async () => {
    mock.supabase.setResult({ data: null, error: { message: 'Network error' } })
    renderPage()

    expect(await screen.findByText(/Couldn't load your listings: Network error/)).toBeInTheDocument()
  })

  it('Mark sold updates that listing to sold', async () => {
    mock.supabase.setResult({ data: [lamp], error: null })
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Mark sold' }))

    expect(mock.supabase.query.update).toHaveBeenCalledWith({ status: 'sold' })
    expect(mock.supabase.query.eq).toHaveBeenCalledWith('id', lamp.id)
    expect(await screen.findByRole('button', { name: 'Relist' })).toBeInTheDocument()
  })
})
