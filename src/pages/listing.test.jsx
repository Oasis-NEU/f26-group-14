// MSG-03 and DATA-14: the listing page contacts the seller through in-app chat, never by email.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { TestSessionProvider } from '../test/renderWithSession'
import { MessagesContext } from '../lib/messagesContext'
import Listing from './listing'

const mock = vi.hoisted(() => ({ supabase: null }))
vi.mock('../lib/supabase', async () => {
  const { createSupabaseMock } = await import('../test/supabaseMock')
  mock.supabase = createSupabaseMock()
  return { supabase: mock.supabase }
})
vi.mock('../components/ui/ProfileMenu', () => ({ default: () => null }))

const lamp = {
  id: 7,
  seller_id: 's1',
  title: 'Desk lamp',
  description: 'Bright',
  price: 15,
  category: 'Dorm & Kitchen',
  condition: 'Good',
  campus: 'Boston',
  meetup_location: 'Snell Library',
  payment_methods: ['Cash'],
  photo_url: null,
  status: 'available',
  created_at: '2026-12-01T12:00:00Z',
  seller: { id: 's1', first_name: 'Paws', last_name: 'Student', avatar_url: null },
}

let openChat
function renderListing(session) {
  openChat = vi.fn()
  render(
    <MemoryRouter initialEntries={['/listing/7']}>
      <TestSessionProvider session={session}>
        <MessagesContext.Provider value={{ openChat, conversations: [], unreadCount: 0 }}>
          <Routes>
            <Route path="/listing/:id" element={<Listing />} />
            <Route path="/signin" element={<h1>Sign in page</h1>} />
          </Routes>
        </MessagesContext.Provider>
      </TestSessionProvider>
    </MemoryRouter>,
  )
}

const buyer = { user: { id: 'b1', email: 'b@northeastern.edu' } }
const seller = { user: { id: 's1', email: 's@northeastern.edu' } }

beforeEach(() => {
  vi.clearAllMocks()
  mock.supabase.setResult({ data: lamp, error: null })
})

describe('Listing page contact buttons', () => {
  it('opens a chat with the seller instead of email', async () => {
    renderListing(buyer)

    await userEvent.click(await screen.findByRole('button', { name: 'Message seller' }))

    expect(openChat).toHaveBeenCalledWith(
      7,
      's1',
      expect.objectContaining({ listing: expect.objectContaining({ title: 'Desk lamp' }), otherUser: lamp.seller }),
    )
    expect(screen.queryByRole('link', { name: /Email seller/ })).not.toBeInTheDocument()
  })

  it('starts an offer with a ready-made message', async () => {
    renderListing(buyer)

    await userEvent.click(await screen.findByRole('button', { name: 'Make an offer' }))

    expect(openChat).toHaveBeenCalledWith(7, 's1', expect.objectContaining({ draft: expect.stringContaining('Desk lamp') }))
  })

  it('does not offer to message yourself on your own listing', async () => {
    renderListing(seller)

    expect(await screen.findByRole('button', { name: 'Mark as sold' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Message seller' })).not.toBeInTheDocument()
  })

  it('sends guests to sign in first', async () => {
    renderListing(null)

    await userEvent.click(await screen.findByRole('link', { name: /Sign in to contact/ }))

    expect(screen.getByRole('heading', { name: 'Sign in page' })).toBeInTheDocument()
  })

  it("never asks for the seller's email (DATA-14)", async () => {
    renderListing(buyer)
    await screen.findByRole('button', { name: 'Message seller' })

    const [columns] = mock.supabase.query.select.mock.calls[0]
    expect(columns).not.toContain('seller_email')
  })
})
