// MSG-04: the full Messages page (/messages). Data comes from useMessages() (ADR-0011).
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { TestSessionProvider } from '../test/renderWithSession'
import { MessagesContext } from '../lib/messagesContext'
import Messages from './messages'

vi.mock('../lib/supabase', async () => {
  const { createSupabaseMock } = await import('../test/supabaseMock')
  return { supabase: createSupabaseMock() }
})
// The nav's account menu runs its own profiles query; it isn't what these tests are about.
vi.mock('../components/ui/ProfileMenu', () => ({ default: () => null }))

const SESSION = { user: { id: 'me', email: 'me@northeastern.edu' } }

function conv(key, name, title, unread = 0) {
  const [listingId, otherUserId] = key.split(':')
  return {
    key,
    listingId: Number(listingId),
    otherUserId,
    listing: { id: Number(listingId), title },
    otherUser: { id: otherUserId, first_name: name },
    messages: [{ id: key, sender_id: otherUserId, recipient_id: 'me', body: `About the ${title}`, created_at: '2026-12-02T12:00:00Z' }],
    lastMessage: { id: key, body: `About the ${title}` },
    unread,
  }
}

let value
function renderPage(path = '/messages', overrides = {}) {
  value = {
    conversations: [conv('5:o1', 'Paws', 'Mini fridge', 1), conv('6:o2', 'Rex', 'Desk lamp')],
    unreadCount: 1,
    send: vi.fn(() => Promise.resolve({ error: null })),
    markRead: vi.fn(() => Promise.resolve()),
    openChat: vi.fn(),
    refresh: vi.fn(),
    dockOpen: false,
    setDockOpen: vi.fn(),
    activeKey: null,
    setActiveKey: vi.fn((key) => {
      value.activeKey = key
    }),
    draft: '',
    loading: false,
    error: '',
    ...overrides,
  }
  return render(
    <MemoryRouter initialEntries={[path]}>
      <TestSessionProvider session={SESSION}>
        <MessagesContext.Provider value={value}>
          <Routes>
            <Route path="/messages" element={<Messages />} />
          </Routes>
        </MessagesContext.Provider>
      </TestSessionProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => vi.clearAllMocks())

describe('Messages page', () => {
  it('lists every conversation', () => {
    renderPage()

    expect(screen.getByRole('heading', { name: 'Messages' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Paws/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Rex/ })).toBeInTheDocument()
  })

  it('selects a conversation when clicked', async () => {
    renderPage()

    await userEvent.click(screen.getByRole('button', { name: /Rex/ }))

    expect(value.setActiveKey).toHaveBeenCalledWith('6:o2')
  })

  it('shows the open conversation and marks it read', () => {
    renderPage('/messages', { activeKey: '5:o1' })

    expect(screen.getByRole('region', { name: 'Conversation with Paws' })).toBeInTheDocument()
    expect(value.markRead).toHaveBeenCalledWith(expect.objectContaining({ key: '5:o1' }))
  })

  it('starts the chat from an old-style link once', () => {
    renderPage('/messages?listing=9&to=s2')

    expect(value.openChat).toHaveBeenCalledTimes(1)
    expect(value.openChat).toHaveBeenCalledWith(9, 's2')
  })

  it('catches up on new messages when the page opens', () => {
    renderPage()

    expect(value.refresh).toHaveBeenCalledTimes(1)
  })

  it('tells you how to start when there are no conversations', () => {
    renderPage('/messages', { conversations: [], unreadCount: 0 })

    expect(screen.getByText(/No messages yet/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Browse listings' })).toHaveAttribute('href', '/feed')
  })
})
