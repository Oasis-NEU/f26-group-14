// MSG-04: the mini chat in the bottom-right corner of every page (ADR-0011).
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { TestSessionProvider } from '../../test/renderWithSession'
import { MessagesContext } from '../../lib/messagesContext'
import ChatDock from './ChatDock'

// Never load the real Supabase client in tests (CI has no .env, so it would throw).
vi.mock('../../lib/supabase', async () => {
  const { createSupabaseMock } = await import('../../test/supabaseMock')
  return { supabase: createSupabaseMock() }
})

const SESSION = { user: { id: 'me' } }
const conversation = {
  key: '5:o1',
  listingId: 5,
  otherUserId: 'o1',
  listing: { id: 5, title: 'Mini fridge' },
  otherUser: { id: 'o1', first_name: 'Paws' },
  messages: [{ id: 1, sender_id: 'o1', recipient_id: 'me', body: 'Still available?', created_at: '2026-12-02T12:00:00Z' }],
  lastMessage: { id: 1, body: 'Still available?' },
  unread: 1,
}

function renderDock({ session = SESSION, path = '/feed', ...overrides } = {}) {
  const value = {
    conversations: [conversation],
    unreadCount: 3,
    send: vi.fn(() => Promise.resolve({ error: null })),
    markRead: vi.fn(() => Promise.resolve()),
    openChat: vi.fn(),
    dockOpen: false,
    setDockOpen: vi.fn(),
    activeKey: null,
    setActiveKey: vi.fn(),
    draft: '',
    loading: false,
    error: '',
    ...overrides,
  }
  render(
    <MemoryRouter initialEntries={[path]}>
      <TestSessionProvider session={session}>
        <MessagesContext.Provider value={value}>
          <ChatDock />
        </MessagesContext.Provider>
      </TestSessionProvider>
    </MemoryRouter>,
  )
  return value
}

describe('ChatDock', () => {
  it('is hidden for guests', () => {
    renderDock({ session: null })

    expect(screen.queryByRole('button', { name: /Messages/ })).not.toBeInTheDocument()
  })

  it('is hidden on the full Messages page', () => {
    renderDock({ path: '/messages' })

    expect(screen.queryByRole('button', { name: /Messages/ })).not.toBeInTheDocument()
  })

  it('shows a Messages button with the unread count', () => {
    renderDock()

    expect(screen.getByRole('button', { name: /Messages/ })).toHaveTextContent('3')
  })

  it('opens when you click the button', async () => {
    const value = renderDock()

    await userEvent.click(screen.getByRole('button', { name: /Messages/ }))

    expect(value.setDockOpen).toHaveBeenCalledWith(true)
  })

  it('lists conversations when open, and opens one when clicked', async () => {
    const value = renderDock({ dockOpen: true })

    expect(screen.getByRole('link', { name: 'Open full page' })).toHaveAttribute('href', '/messages')
    await userEvent.click(screen.getByRole('button', { name: /Paws/ }))

    expect(value.setActiveKey).toHaveBeenCalledWith('5:o1')
  })

  it('shows the open conversation, marks it read, and goes back to the list', async () => {
    const value = renderDock({ dockOpen: true, activeKey: '5:o1' })

    expect(screen.getByText('Still available?')).toBeInTheDocument()
    expect(value.markRead).toHaveBeenCalledWith(conversation)

    await userEvent.click(screen.getByRole('button', { name: 'Back to conversations' }))
    expect(value.setActiveKey).toHaveBeenCalledWith(null)
  })

  it('sends from the dock to the other person about the item', async () => {
    const value = renderDock({ dockOpen: true, activeKey: '5:o1' })

    await userEvent.type(screen.getByRole('textbox', { name: /Message Paws/ }), 'Yes!{Enter}')

    expect(value.send).toHaveBeenCalledWith(5, 'o1', 'Yes!')
  })

  it('closes on Escape', async () => {
    const value = renderDock({ dockOpen: true })

    await userEvent.keyboard('{Escape}')

    expect(value.setDockOpen).toHaveBeenCalledWith(false)
  })
})
