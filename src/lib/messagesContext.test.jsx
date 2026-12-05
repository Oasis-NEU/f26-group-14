// MSG-04/05: MessagesProvider loads my messages once and shares them with the chat dock, the
// Messages page, and the nav badge (ADR-0011).
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useLayoutEffect } from 'react'
import { act, render, screen, waitFor } from '@testing-library/react'
import { TestSessionProvider } from '../test/renderWithSession'
import { MessagesProvider, useMessages } from './messagesContext'
import * as messagesApi from './messages'

// Never load the real Supabase client in tests (CI has no .env, so it would throw).
vi.mock('./supabase', async () => {
  const { createSupabaseMock } = await import('../test/supabaseMock')
  return { supabase: createSupabaseMock() }
})

vi.mock('./messages', async (importOriginal) => {
  const real = await importOriginal()
  return {
    ...real,
    fetchMyMessages: vi.fn(),
    sendMessage: vi.fn(),
    markConversationRead: vi.fn(),
    fetchConversationDetails: vi.fn(),
    subscribeToMyMessages: vi.fn(),
  }
})

const ME = 'me'
const SESSION = { user: { id: ME, email: 'me@northeastern.edu' } }

function msg(id, from, to, minutesAgo, extra = {}) {
  return {
    id,
    listing_id: 5,
    sender_id: from,
    recipient_id: to,
    body: `message ${id}`,
    created_at: new Date(Date.UTC(2026, 11, 2, 12, 0) - minutesAgo * 60000).toISOString(),
    read_at: null,
    ...extra,
  }
}

const THREE = [msg(1, 'o1', ME, 30), msg(2, ME, 'o1', 20), msg(3, 'o1', ME, 10)]

// Prints what useMessages() returns and keeps a handle so tests can call its functions.
// useLayoutEffect, not useEffect: it runs in the same step that updates the page, so once a
// waitFor sees new text on screen, probe.current already holds that render's values. (With
// useEffect there was a short gap where the page was new but probe.current was the previous
// render's, and a busy test run sometimes landed in it.)
const probe = { current: null }
function Probe() {
  const latest = useMessages()
  useLayoutEffect(() => {
    probe.current = latest
  })
  return (
    <div>
      <p data-testid="count">{latest.conversations.length}</p>
      <p data-testid="unread">{latest.unreadCount}</p>
      <p data-testid="first-name">{latest.conversations[0]?.otherUser?.first_name ?? ''}</p>
      <p data-testid="first-size">{latest.conversations[0]?.messages.length ?? ''}</p>
    </div>
  )
}

function renderProvider(session = SESSION) {
  return render(
    <TestSessionProvider session={session}>
      <MessagesProvider>
        <Probe />
      </MessagesProvider>
    </TestSessionProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  messagesApi.fetchMyMessages.mockResolvedValue({ data: THREE, error: null })
  messagesApi.fetchConversationDetails.mockResolvedValue({
    listings: { 5: { id: 5, title: 'Lamp', seller_id: ME } },
    people: { o1: { id: 'o1', first_name: 'Paws' } },
  })
  messagesApi.markConversationRead.mockResolvedValue({ error: null })
  messagesApi.subscribeToMyMessages.mockReturnValue(vi.fn())
})

describe('MessagesProvider', () => {
  it('does nothing for a guest', () => {
    renderProvider(null)

    expect(messagesApi.fetchMyMessages).not.toHaveBeenCalled()
    expect(screen.getByTestId('unread')).toHaveTextContent('0')
  })

  it('groups my messages into conversations with the other person and an unread count', async () => {
    renderProvider()

    await waitFor(() => expect(screen.getByTestId('first-name')).toHaveTextContent('Paws'))
    expect(screen.getByTestId('count')).toHaveTextContent('1')
    expect(screen.getByTestId('unread')).toHaveTextContent('2')
    expect(messagesApi.fetchMyMessages).toHaveBeenCalledWith(ME)
  })

  it('adds a sent message right away, without reloading', async () => {
    messagesApi.sendMessage.mockResolvedValue({ data: msg(4, ME, 'o1', 0), error: null })
    renderProvider()
    await waitFor(() => expect(screen.getByTestId('first-size')).toHaveTextContent('3'))

    let result
    await act(async () => {
      result = await probe.current.send(5, 'o1', 'hello')
    })

    expect(result.error).toBeNull()
    expect(messagesApi.sendMessage).toHaveBeenCalledWith({ listingId: 5, recipientId: 'o1', body: 'hello' })
    expect(screen.getByTestId('first-size')).toHaveTextContent('4')
    expect(messagesApi.fetchMyMessages).toHaveBeenCalledTimes(1)
  })

  it('marks a conversation read', async () => {
    renderProvider()
    await waitFor(() => expect(screen.getByTestId('unread')).toHaveTextContent('2'))

    await act(async () => {
      await probe.current.markRead(probe.current.conversations[0])
    })

    expect(screen.getByTestId('unread')).toHaveTextContent('0')
    expect(messagesApi.markConversationRead).toHaveBeenCalledWith({ listingId: 5, otherUserId: 'o1', myId: ME })
  })

  it('opens the dock on a brand-new conversation with a draft', async () => {
    renderProvider()
    await waitFor(() => expect(screen.getByTestId('count')).toHaveTextContent('1'))

    act(() => probe.current.openChat(9, 's2', { draft: 'Would you take $10?' }))

    expect(probe.current.dockOpen).toBe(true)
    expect(probe.current.activeKey).toBe('9:s2')
    expect(probe.current.draft).toBe('Would you take $10?')
    const fresh = probe.current.conversations.find((c) => c.key === '9:s2')
    expect(fresh.messages).toEqual([])
    expect(fresh.lastMessage).toBeNull()
    await waitFor(() => expect(messagesApi.fetchConversationDetails).toHaveBeenCalledWith([9], ['s2']))
  })

  it('forgets the offer draft when you switch to another conversation', async () => {
    renderProvider()
    await waitFor(() => expect(screen.getByTestId('count')).toHaveTextContent('1'))

    act(() => probe.current.openChat(9, 's2', { draft: 'Would you take $10?' }))
    act(() => probe.current.setActiveKey('5:o1'))

    expect(probe.current.draft).toBe('')
  })

  it('forgets the offer draft once a message is sent', async () => {
    messagesApi.sendMessage.mockResolvedValue({ data: { ...msg(4, ME, 's2', 0), listing_id: 9 }, error: null })
    renderProvider()
    await waitFor(() => expect(screen.getByTestId('count')).toHaveTextContent('1'))

    act(() => probe.current.openChat(9, 's2', { draft: 'Would you take $10?' }))
    await act(async () => {
      await probe.current.send(9, 's2', 'Would you take $10?')
    })

    expect(probe.current.draft).toBe('')
  })

  it("closes the dock and drops the draft when a different person signs in", async () => {
    const view = renderProvider()
    await waitFor(() => expect(screen.getByTestId('count')).toHaveTextContent('1'))
    act(() => probe.current.openChat(9, 's2', { draft: 'Would you take $10?' }))

    view.rerender(
      <TestSessionProvider session={{ user: { id: 'someone-else' } }}>
        <MessagesProvider>
          <Probe />
        </MessagesProvider>
      </TestSessionProvider>,
    )

    expect(probe.current.dockOpen).toBe(false)
    expect(probe.current.activeKey).toBeNull()
    expect(probe.current.draft).toBe('')
  })

  it('reloads messages when live updates reconnect after a drop', async () => {
    let onStatus
    messagesApi.subscribeToMyMessages.mockImplementation((_id, _onChange, statusCallback) => {
      onStatus = statusCallback
      return vi.fn()
    })
    renderProvider()
    await waitFor(() => expect(screen.getByTestId('first-size')).toHaveTextContent('3'))

    act(() => onStatus('SUBSCRIBED'))
    expect(messagesApi.fetchMyMessages).toHaveBeenCalledTimes(1)

    messagesApi.fetchMyMessages.mockResolvedValue({ data: [...THREE, msg(8, 'o1', ME, 0)], error: null })
    act(() => onStatus('CHANNEL_ERROR'))
    await act(async () => onStatus('SUBSCRIBED'))

    expect(messagesApi.fetchMyMessages).toHaveBeenCalledTimes(2)
    await waitFor(() => expect(screen.getByTestId('first-size')).toHaveTextContent('4'))
  })

  it('reloads messages when you open the dock', async () => {
    renderProvider()
    await waitFor(() => expect(screen.getByTestId('count')).toHaveTextContent('1'))

    await act(async () => probe.current.setDockOpen(true))

    expect(messagesApi.fetchMyMessages).toHaveBeenCalledTimes(2)
  })

  it('reloads messages when you come back to the tab', async () => {
    renderProvider()
    await waitFor(() => expect(screen.getByTestId('count')).toHaveTextContent('1'))

    await act(async () => document.dispatchEvent(new Event('visibilitychange')))

    expect(messagesApi.fetchMyMessages).toHaveBeenCalledTimes(2)
  })

  it('still loads messages when live updates are unavailable', async () => {
    messagesApi.subscribeToMyMessages.mockImplementation(() => {
      throw new Error('no websocket')
    })
    renderProvider()

    await waitFor(() => expect(screen.getByTestId('count')).toHaveTextContent('1'))
  })

  it('adds messages that arrive live', async () => {
    let onChange
    messagesApi.subscribeToMyMessages.mockImplementation((_id, callback) => {
      onChange = callback
      return vi.fn()
    })
    renderProvider()
    await waitFor(() => expect(screen.getByTestId('first-size')).toHaveTextContent('3'))

    act(() => onChange(msg(9, 'o1', ME, 0)))

    expect(screen.getByTestId('first-size')).toHaveTextContent('4')
    expect(screen.getByTestId('unread')).toHaveTextContent('3')
  })

  it('keeps a conversation whose listing was deleted, with no listing', async () => {
    messagesApi.fetchConversationDetails.mockResolvedValue({ listings: {}, people: {} })
    renderProvider()

    await waitFor(() => expect(probe.current.conversations[0]?.listingStatus).toBe('missing'))
    expect(probe.current.conversations[0].listing).toBeNull()
  })

  it('says the listing is still loading until the details arrive', async () => {
    let finish
    messagesApi.fetchConversationDetails.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    renderProvider()

    await waitFor(() => expect(screen.getByTestId('count')).toHaveTextContent('1'))
    expect(probe.current.conversations[0].listingStatus).toBe('loading')

    await act(async () => finish({ listings: { 5: { id: 5, title: 'Lamp' } }, people: {} }))
    expect(probe.current.conversations[0].listingStatus).toBe('found')
  })

  it('tries the details again after a failed lookup', async () => {
    messagesApi.fetchConversationDetails.mockResolvedValueOnce({ listings: {}, people: {}, error: { message: 'offline' } })
    renderProvider()
    await waitFor(() => expect(messagesApi.fetchConversationDetails).toHaveBeenCalledTimes(1))
    expect(probe.current.conversations[0].listingStatus).toBe('loading')

    act(() => probe.current.openChat(5, 'o1'))

    await waitFor(() => expect(messagesApi.fetchConversationDetails).toHaveBeenCalledTimes(2))
    expect(messagesApi.fetchConversationDetails).toHaveBeenLastCalledWith([5], ['o1'])
    await waitFor(() => expect(probe.current.conversations[0].listingStatus).toBe('found'))
  })

  it('shows a chat opened from a listing right away, using the listing it was given', async () => {
    messagesApi.fetchConversationDetails.mockReturnValue(new Promise(() => {}))
    renderProvider()
    await waitFor(() => expect(screen.getByTestId('count')).toHaveTextContent('1'))

    act(() =>
      probe.current.openChat(9, 's2', {
        listing: { id: 9, title: 'Bike', seller_id: 's2' },
        otherUser: { id: 's2', first_name: 'Rex' },
      }),
    )

    const chat = probe.current.conversations.find((c) => c.key === '9:s2')
    expect(chat.listing.title).toBe('Bike')
    expect(chat.listingStatus).toBe('found')
    expect(chat.otherUser.first_name).toBe('Rex')
  })

  it('stops listening when it unmounts', async () => {
    const unsubscribe = vi.fn()
    messagesApi.subscribeToMyMessages.mockReturnValue(unsubscribe)
    const { unmount } = renderProvider()
    await waitFor(() => expect(messagesApi.subscribeToMyMessages).toHaveBeenCalled())

    unmount()

    expect(unsubscribe).toHaveBeenCalled()
  })
})
