import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useSession } from './auth'
import {
  conversationKey,
  fetchConversationDetails,
  fetchMyMessages,
  groupConversations,
  markConversationRead,
  sendMessage,
  subscribeToMyMessages,
} from './messages'

// MSG-04/05: one shared "messages brain" for the whole app (ADR-0011).
//
// <MessagesProvider> sits inside <AuthProvider> in src/main.jsx. For a signed-in user it loads
// their messages once, keeps ONE Realtime subscription, and shares everything with the chat dock,
// the Messages page, and the nav badge, so they always agree.
//
//   const { conversations, unreadCount, send, markRead, openChat } = useMessages()
//
//   conversations - newest first: { key, listingId, otherUserId, messages (oldest first),
//                   lastMessage (null for a new chat), listing, otherUser, unread,
//                   listingStatus: 'loading' | 'found' | 'missing' (missing = the listing was deleted) }
//   send(listingId, recipientId, body)        -> Promise<{ error }>, adds the message right away
//   markRead(conversation)                    -> marks the other person's messages read
//   openChat(listingId, otherUserId, { draft, listing, otherUser }) -> opens the dock on that
//                   conversation; pass the listing and person when you have them so it shows at once
//   refresh()                                 -> reload everything (the Messages page calls it on open)
//   dockOpen / setDockOpen, activeKey / setActiveKey, draft - the dock's state
//
// Outside a provider (or for a guest) it returns empty values, so components can use it anywhere.

const EMPTY = {
  conversations: [],
  unreadCount: 0,
  loading: false,
  error: '',
  send: async () => ({ error: { message: 'Sign in to send messages.' } }),
  markRead: async () => {},
  openChat: () => {},
  refresh: async () => {},
  dockOpen: false,
  setDockOpen: () => {},
  activeKey: null,
  setActiveKey: () => {},
  draft: '',
}

// eslint-disable-next-line react-refresh/only-export-components -- the context belongs next to its provider
export const MessagesContext = createContext(EMPTY)

// eslint-disable-next-line react-refresh/only-export-components -- the hook belongs next to its provider
export function useMessages() {
  return useContext(MessagesContext)
}

export function MessagesProvider({ children }) {
  const { session } = useSession()
  const myId = session?.user.id ?? null

  // Everything that belongs to one user is stored with their id, so after a sign-out or a switch
  // of account the old user's messages are never shown (no reset needed inside an effect).
  const [store, setStore] = useState({ userId: null, messages: [] })
  const [loadedFor, setLoadedFor] = useState(null)
  const [errorFor, setErrorFor] = useState({ userId: null, message: '' })
  const [pending, setPending] = useState({ userId: null, chats: [] })
  const [details, setDetails] = useState({ listings: {}, people: {} })
  const requested = useRef({ listings: new Set(), people: new Set() })

  // The dock's state also belongs to one user: when someone else signs in on this browser,
  // their dock starts closed with no open conversation and no leftover draft.
  const [dock, setDock] = useState({ userId: null, open: false, activeKey: null, draft: '' })
  const myDock = dock.userId === myId ? dock : { open: false, activeKey: null, draft: '' }
  function updateDock(changes) {
    setDock((previous) => ({
      ...(previous.userId === myId ? previous : { open: false, activeKey: null, draft: '' }),
      ...changes,
      userId: myId,
    }))
  }
  const setDockOpen = (open) => {
    updateDock({ open })
    if (open) reload() // catch up on anything live updates missed
  }
  // Switching conversations drops any "Make an offer" draft, so it can't show up in another chat.
  const setActiveKey = (activeKey) => updateDock({ activeKey, draft: '' })

  const messages = useMemo(() => (store.userId === myId ? store.messages : []), [store, myId])

  // Fetch the listings and people we haven't looked up yet, and add them to `details`.
  // An id that was looked up but not found is stored as null (deleted). If the lookup fails, the
  // ids are forgotten so the next openChat / refresh tries again (flaky Wi-Fi shouldn't make a chat
  // look deleted for the rest of the session).
  async function loadDetails(listingIds, personIds) {
    const newListings = [...new Set(listingIds)].filter((id) => !requested.current.listings.has(id))
    const newPeople = [...new Set(personIds)].filter((id) => !requested.current.people.has(id))
    if (!newListings.length && !newPeople.length) return
    newListings.forEach((id) => requested.current.listings.add(id))
    newPeople.forEach((id) => requested.current.people.add(id))

    const found = await fetchConversationDetails(newListings, newPeople)
    if (found.error) {
      newListings.forEach((id) => requested.current.listings.delete(id))
      newPeople.forEach((id) => requested.current.people.delete(id))
      return
    }
    setDetails((previous) => ({
      listings: { ...previous.listings, ...withMissing(newListings, found.listings) },
      people: { ...previous.people, ...withMissing(newPeople, found.people) },
    }))
  }

  function loadDetailsForMessages(rows, userId) {
    loadDetails(
      rows.map((m) => m.listing_id),
      rows.map((m) => (m.sender_id === userId ? m.recipient_id : m.sender_id)),
    )
  }

  // The signed-in user right now, so a reload that finishes after a sign-out is ignored.
  const currentUser = useRef(myId)
  useEffect(() => {
    currentUser.current = myId
  }, [myId])

  // Fetch everything again (live updates can drop on flaky Wi-Fi). Replaces what we have.
  async function reload() {
    const userId = currentUser.current
    if (!userId) return
    const { data, error } = await fetchMyMessages(userId)
    if (error || currentUser.current !== userId) return
    setStore({ userId, messages: data ?? [] })
    loadDetailsForMessages(data ?? [], userId)
  }

  useEffect(() => {
    if (!myId) return undefined
    let ignore = false
    let unsubscribe = () => {}
    let droppedSinceLoad = false

    async function load() {
      const { data, error } = await fetchMyMessages(myId)
      if (ignore) return
      if (error) {
        setErrorFor({ userId: myId, message: error.message })
      } else {
        setStore({ userId: myId, messages: data ?? [] })
        loadDetailsForMessages(data ?? [], myId)
      }
      setLoadedFor(myId)
    }
    load()

    // Live updates. If Realtime isn't available (demo mode, a blocked websocket), the chat still
    // works: sending adds messages right away, and a reload shows anything new.
    try {
      unsubscribe = subscribeToMyMessages(myId, (message) => {
        if (ignore || !message) return
        if (message.sender_id !== myId && message.recipient_id !== myId) return
        setStore((previous) =>
          previous.userId === myId ? { userId: myId, messages: mergeById(previous.messages, message) } : previous,
        )
        loadDetailsForMessages([message], myId)
      }, (status) => {
        // After a drop, the first successful reconnect reloads whatever arrived in between.
        if (status === 'SUBSCRIBED') {
          if (droppedSinceLoad && !ignore) reload()
          droppedSinceLoad = false
        } else {
          droppedSinceLoad = true
        }
      })
    } catch {
      unsubscribe = () => {}
    }

    // Coming back to the tab also catches up.
    function handleVisibility() {
      if (document.visibilityState !== 'hidden' && !ignore) reload()
    }
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      ignore = true
      unsubscribe()
      document.removeEventListener('visibilitychange', handleVisibility)
    }
    // loadDetails only reads refs and calls setState, so it doesn't need to be a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myId])

  const conversations = useMemo(() => {
    if (!myId) return []
    const grouped = groupConversations(messages, myId)
    const existing = new Set(grouped.map((c) => c.key))
    const newChats = (pending.userId === myId ? pending.chats : [])
      .map(({ listingId, otherUserId }) => ({
        key: conversationKey(listingId, otherUserId),
        listingId,
        otherUserId,
        messages: [],
        lastMessage: null,
      }))
      .filter((c) => !existing.has(c.key))

    return [...newChats, ...grouped].map((c) => {
      const known = c.listingId in details.listings
      return {
        ...c,
        listing: details.listings[c.listingId] ?? null,
        listingStatus: !known ? 'loading' : details.listings[c.listingId] ? 'found' : 'missing',
        otherUser: details.people[c.otherUserId] ?? null,
        unread: c.messages.filter((m) => m.recipient_id === myId && !m.read_at).length,
      }
    })
  }, [messages, pending, details, myId])

  const unreadCount = conversations.reduce((total, c) => total + c.unread, 0)

  async function send(listingId, recipientId, body) {
    const { data, error } = await sendMessage({ listingId, recipientId, body })
    if (error) return { error }
    setStore((previous) => ({
      userId: myId,
      messages: mergeById(previous.userId === myId ? previous.messages : [], data),
    }))
    updateDock({ draft: '' }) // the draft has been used
    return { error: null }
  }

  async function markRead(conversation) {
    if (!conversation?.unread) return
    const now = new Date().toISOString()
    const isUnreadToMe = (m) =>
      m.listing_id === conversation.listingId &&
      m.sender_id === conversation.otherUserId &&
      m.recipient_id === myId &&
      !m.read_at
    setStore((previous) => ({
      ...previous,
      messages: previous.messages.map((m) => (isUnreadToMe(m) ? { ...m, read_at: now } : m)),
    }))
    await markConversationRead({
      listingId: conversation.listingId,
      otherUserId: conversation.otherUserId,
      myId,
    })
  }

  function openChat(listingId, otherUserId, { draft: startingDraft = '', listing, otherUser } = {}) {
    if (!myId) return
    // The listing page already has the listing and seller, so show them immediately.
    if (listing || otherUser) {
      if (listing) requested.current.listings.add(listingId)
      if (otherUser) requested.current.people.add(otherUserId)
      setDetails((previous) => ({
        listings: listing ? { ...previous.listings, [listingId]: listing } : previous.listings,
        people: otherUser ? { ...previous.people, [otherUserId]: otherUser } : previous.people,
      }))
    }
    setPending((previous) => {
      const chats = previous.userId === myId ? previous.chats : []
      const already = chats.some((c) => c.listingId === listingId && c.otherUserId === otherUserId)
      return { userId: myId, chats: already ? chats : [...chats, { listingId, otherUserId }] }
    })
    updateDock({ open: true, activeKey: conversationKey(listingId, otherUserId), draft: startingDraft })
    loadDetails([listingId], [otherUserId])
  }

  const value = myId
    ? {
        conversations,
        unreadCount,
        loading: loadedFor !== myId,
        error: errorFor.userId === myId ? errorFor.message : '',
        send,
        markRead,
        openChat,
        refresh: reload,
        dockOpen: myDock.open,
        setDockOpen,
        activeKey: myDock.activeKey,
        setActiveKey,
        draft: myDock.draft,
      }
    : EMPTY

  return <MessagesContext.Provider value={value}>{children}</MessagesContext.Provider>
}

// { 5: listing } plus null for every requested id that didn't come back (it was deleted).
function withMissing(ids, found) {
  const result = {}
  for (const id of ids) result[id] = found[id] ?? null
  return result
}

function mergeById(list, message) {
  const index = list.findIndex((m) => m.id === message.id)
  if (index === -1) return [...list, message]
  const copy = [...list]
  copy[index] = { ...copy[index], ...message }
  return copy
}
