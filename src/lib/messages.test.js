// MSG-02: every Supabase call for in-app messaging lives in src/lib/messages.js (ADR-0011).
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  MAX_MESSAGE_LENGTH,
  MESSAGE_COLUMNS,
  fetchConversationDetails,
  fetchMyMessages,
  markConversationRead,
  sendMessage,
  subscribeToMyMessages,
} from './messages'

const mock = vi.hoisted(() => ({ supabase: null }))
vi.mock('./supabase', async () => {
  const { createSupabaseMock } = await import('../test/supabaseMock')
  mock.supabase = createSupabaseMock()
  return { supabase: mock.supabase }
})

beforeEach(() => {
  vi.clearAllMocks()
  mock.supabase.setResult({ data: [], error: null })
})

describe('fetchMyMessages', () => {
  it('asks for messages I sent or received, oldest first', async () => {
    await fetchMyMessages('u1')

    expect(mock.supabase.from).toHaveBeenCalledWith('messages')
    expect(mock.supabase.query.select).toHaveBeenCalledWith(MESSAGE_COLUMNS)
    expect(mock.supabase.query.or).toHaveBeenCalledWith('sender_id.eq.u1,recipient_id.eq.u1')
    expect(mock.supabase.query.order).toHaveBeenCalledWith('created_at', { ascending: true })
  })
})

describe('sendMessage', () => {
  it('trims the text and sends it to the recipient about the listing', async () => {
    mock.supabase.setResult({ data: { id: 1, body: 'hi' }, error: null })

    const { data, error } = await sendMessage({ listingId: 5, recipientId: 's1', body: '  hi  ' })

    expect(error).toBeNull()
    expect(data).toEqual({ id: 1, body: 'hi' })
    expect(mock.supabase.query.insert).toHaveBeenCalledWith({ listing_id: 5, recipient_id: 's1', body: 'hi' })
    expect(mock.supabase.query.select).toHaveBeenCalledWith(MESSAGE_COLUMNS)
  })

  it('refuses a message that is only spaces, without asking Supabase', async () => {
    const { data, error } = await sendMessage({ listingId: 5, recipientId: 's1', body: '   \n ' })

    expect(data).toBeNull()
    expect(error.message).toMatch(/empty/i)
    expect(mock.supabase.from).not.toHaveBeenCalled()
  })

  it(`refuses a message longer than ${MAX_MESSAGE_LENGTH} characters`, async () => {
    const { error } = await sendMessage({ listingId: 5, recipientId: 's1', body: 'a'.repeat(1001) })

    expect(error.message).toMatch(/1000/)
    expect(mock.supabase.from).not.toHaveBeenCalled()
  })
})

describe('markConversationRead', () => {
  it("marks the other person's unread messages to me in that listing as read", async () => {
    await markConversationRead({ listingId: 5, otherUserId: 'o1', myId: 'u1' })

    expect(mock.supabase.from).toHaveBeenCalledWith('messages')
    const [changes] = mock.supabase.query.update.mock.calls[0]
    expect(typeof changes.read_at).toBe('string')
    expect(mock.supabase.query.eq).toHaveBeenCalledWith('listing_id', 5)
    expect(mock.supabase.query.eq).toHaveBeenCalledWith('sender_id', 'o1')
    expect(mock.supabase.query.eq).toHaveBeenCalledWith('recipient_id', 'u1')
    expect(mock.supabase.query.is).toHaveBeenCalledWith('read_at', null)
  })
})

describe('fetchConversationDetails', () => {
  it('makes no queries when there is nothing to look up', async () => {
    const result = await fetchConversationDetails([], [])

    expect(result).toEqual({ listings: {}, people: {}, error: null })
    expect(mock.supabase.from).not.toHaveBeenCalled()
  })

  it('returns listings and people keyed by id', async () => {
    mock.supabase.setResult({ data: [{ id: 5, title: 'Lamp' }], error: null })

    const { listings } = await fetchConversationDetails([5], [])

    expect(mock.supabase.query.in).toHaveBeenCalledWith('id', [5])
    expect(listings[5].title).toBe('Lamp')
  })
})

describe('fetchConversationDetails errors', () => {
  it('reports an error instead of pretending the listings were deleted', async () => {
    mock.supabase.setResult({ data: null, error: { message: 'Network down' } })

    const result = await fetchConversationDetails([5], ['o1'])

    expect(result.error).toEqual({ message: 'Network down' })
  })
})

describe('subscribeToMyMessages', () => {
  it('reports the connection status so the app can catch up after a drop', () => {
    const onStatus = vi.fn()
    subscribeToMyMessages('u1', () => {}, onStatus)

    const [statusCallback] = mock.supabase.channelObject.subscribe.mock.calls.at(-1)
    statusCallback('CHANNEL_ERROR')

    expect(onStatus).toHaveBeenCalledWith('CHANNEL_ERROR')
  })

  it('opens one channel for me and closes it when unsubscribed', () => {
    const unsubscribe = subscribeToMyMessages('u1', () => {})

    expect(mock.supabase.channel).toHaveBeenCalledWith('messages:u1')
    unsubscribe()
    expect(mock.supabase.removeChannel).toHaveBeenCalledTimes(1)
  })
})
