import { useEffect, useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import PageShell from '../components/ui/PageShell'
import TopNav from '../components/ui/TopNav'
import Button from '../components/ui/Button'
import GlassCard from '../components/ui/GlassCard'
import ConversationList from '../components/messages/ConversationList'
import ConversationThread from '../components/messages/ConversationThread'
import { useSession } from '../lib/auth'
import { useMessages } from '../lib/messagesContext'

// The full Messages page (MSG-04): conversations on the left, the open one on the right
// (one at a time on a phone). The mini chat dock shows the same conversations on every other page.
// Everything comes from useMessages() (src/lib/messagesContext.jsx), so the dock, this page, and
// the nav badge always agree. Layout first built by Zane in #10.
export default function Messages() {
  const { session } = useSession()
  const { conversations, loading, error, send, markRead, openChat, refresh, setDockOpen, activeKey, setActiveKey, draft } =
    useMessages()
  const [searchParams] = useSearchParams()
  const startedFromLink = useRef(false)

  // Opening the page catches up on anything live updates missed, and links like
  // /messages?listing=12&to=<seller id> start (or open) that conversation. Both once.
  useEffect(() => {
    if (startedFromLink.current) return
    startedFromLink.current = true
    refresh()
    const listingId = Number(searchParams.get('listing'))
    const otherUserId = searchParams.get('to')
    if (listingId && otherUserId) {
      openChat(listingId, otherUserId)
      setDockOpen(false) // this page is showing it; don't pop the dock open when they leave
    }
  }, [searchParams, openChat, refresh, setDockOpen])

  const active = activeKey ? conversations.find((c) => c.key === activeKey) : null

  // Opening a conversation marks the other person's messages as read.
  useEffect(() => {
    if (active?.unread) markRead(active)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.key, active?.unread])

  return (
    <PageShell variant="gradient">
      <TopNav />
      <h1 className="page-title">Messages</h1>

      {loading ? (
        <p className="state">Loading messages...</p>
      ) : error ? (
        <p className="form-message" role="alert">
          Couldn't load your messages: {error}
        </p>
      ) : conversations.length === 0 ? (
        <GlassCard variant="card" className="messages-empty">
          <p>No messages yet. Find something you like and tap Message seller on the listing.</p>
          <Button as={Link} to="/feed" variant="primary">
            Browse listings
          </Button>
        </GlassCard>
      ) : (
        <GlassCard variant="panel" className={active ? 'messages-page messages-page--thread' : 'messages-page'}>
          <div className="messages-page__list">
            <ConversationList conversations={conversations} activeKey={activeKey} onSelect={setActiveKey} />
          </div>
          <div className="messages-page__thread">
            {active ? (
              <ConversationThread
                key={active.key}
                conversation={active}
                myId={session.user.id}
                initialDraft={draft}
                onBack={() => setActiveKey(null)}
                onSend={(body) => send(active.listingId, active.otherUserId, body)}
              />
            ) : (
              <p className="chat-empty">Pick a conversation to read it.</p>
            )}
          </div>
        </GlassCard>
      )}
    </PageShell>
  )
}
