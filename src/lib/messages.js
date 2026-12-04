// In-app messaging: every Supabase call for messages lives here (ADR-0011), so pages and the chat
// dock never write raw queries, and tests only need to mock this one module.
//
// Who can read or send what is enforced by RLS on public.messages (supabase/migrations/*_messages*.sql).
// These helpers only shape the requests.
import { supabase } from './supabase'

export { conversationKey, groupConversations } from './conversations'

export const MAX_MESSAGE_LENGTH = 1000
export const MESSAGE_COLUMNS = 'id, listing_id, sender_id, recipient_id, body, created_at, read_at'

// Every message I sent or received, oldest first. Returns { data, error }.
export async function fetchMyMessages(myId) {
  return supabase
    .from('messages')
    .select(MESSAGE_COLUMNS)
    .or(`sender_id.eq.${myId},recipient_id.eq.${myId}`)
    .order('created_at', { ascending: true })
}

// Sends one message about a listing. Returns { data: the saved message, error }.
// Empty or too-long text is refused here, before it reaches the database (which refuses it too).
export async function sendMessage({ listingId, recipientId, body }) {
  const text = body.trim()
  if (!text) return { data: null, error: { message: "A message can't be empty." } }
  if (text.length > MAX_MESSAGE_LENGTH) {
    return { data: null, error: { message: `Messages can be up to ${MAX_MESSAGE_LENGTH} characters.` } }
  }

  return supabase
    .from('messages')
    .insert({ listing_id: listingId, recipient_id: recipientId, body: text })
    .select(MESSAGE_COLUMNS)
    .single()
}

// Marks the other person's unread messages to me, in one conversation, as read. Returns { error }.
export async function markConversationRead({ listingId, otherUserId, myId }) {
  const { error } = await supabase
    .from('messages')
    .update({ read_at: new Date().toISOString() })
    .eq('listing_id', listingId)
    .eq('sender_id', otherUserId)
    .eq('recipient_id', myId)
    .is('read_at', null)
  return { error }
}

// Looks up the listings and people that conversations are about, one query each.
// Returns { listings: { [id]: listing }, people: { [id]: person }, error }. Missing ones (for example
// a deleted listing) simply aren't in the result. `error` is set if either lookup failed, so the
// caller can try again instead of treating everything as deleted.
export async function fetchConversationDetails(listingIds, personIds) {
  const [listingResult, peopleResult] = await Promise.all([
    listingIds.length
      ? supabase.from('listings').select('id, title, photo_url, price, seller_id').in('id', listingIds)
      : { data: [] },
    personIds.length
      ? supabase.from('profiles').select('id, first_name, last_name, avatar_url').in('id', personIds)
      : { data: [] },
  ])

  return {
    listings: byId(listingResult.data),
    people: byId(peopleResult.data),
    error: listingResult.error ?? peopleResult.error ?? null,
  }
}

// Calls onChange(message) whenever one of my messages is inserted or updated (Realtime), and
// onStatus(status) when the connection changes ('SUBSCRIBED', 'CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED').
// Returns a function that stops listening.
export function subscribeToMyMessages(myId, onChange, onStatus = () => {}) {
  const channel = supabase
    .channel(`messages:${myId}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) =>
      onChange(payload.new),
    )
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, (payload) =>
      onChange(payload.new),
    )
    .subscribe((status) => onStatus(status))

  return () => {
    supabase.removeChannel(channel)
  }
}

function byId(rows) {
  const result = {}
  for (const row of rows ?? []) result[row.id] = row
  return result
}
