import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useSession } from '../../lib/auth'
import { useMessages } from '../../lib/messagesContext'
import ConversationList from './ConversationList'
import ConversationThread from './ConversationThread'

// The mini chat in the bottom-right corner of every page (MSG-04, ADR-0011), so people can keep
// browsing while they wait for replies. It shows your conversations; pick one to read and reply,
// then go back to the list. Signed-in users only, and hidden on /messages (the full page).
// All of its data and open/closed state comes from useMessages() (src/lib/messagesContext.jsx).
export default function ChatDock() {
  const { session } = useSession()
  const location = useLocation()
  const { conversations, unreadCount, send, markRead, dockOpen, setDockOpen, activeKey, setActiveKey, draft } =
    useMessages()

  const active = activeKey ? conversations.find((c) => c.key === activeKey) : null
  const hidden = !session || location.pathname.startsWith('/messages')

  // Opening a conversation marks the other person's messages as read.
  useEffect(() => {
    if (!hidden && dockOpen && active?.unread) markRead(active)
    // Re-run only when the open conversation or its unread count changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hidden, dockOpen, active?.key, active?.unread])

  // Escape closes the dock.
  useEffect(() => {
    if (hidden || !dockOpen) return undefined
    function handleKey(event) {
      if (event.key === 'Escape') setDockOpen(false)
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [hidden, dockOpen, setDockOpen])

  if (hidden) return null

  return (
    <aside className={dockOpen ? 'chat-dock chat-dock--open' : 'chat-dock'} aria-label="Chat">
      {dockOpen && (
        <div className="chat-dock__panel" role="dialog" aria-label="Messages">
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
            <>
              <header className="chat-dock__header">
                <strong>Messages</strong>
                <Link to="/messages" onClick={() => setDockOpen(false)}>
                  Open full page
                </Link>
              </header>
              <ConversationList conversations={conversations} activeKey={activeKey} onSelect={setActiveKey} compact />
            </>
          )}
        </div>
      )}

      <button
        type="button"
        className="chat-dock__toggle"
        aria-expanded={dockOpen}
        onClick={() => setDockOpen(!dockOpen)}
      >
        <span>{dockOpen ? 'Close' : 'Messages'}</span>
        {unreadCount > 0 && (
          <span className="chat-badge" aria-label={`${unreadCount} unread`}>
            {unreadCount}
          </span>
        )}
      </button>
    </aside>
  )
}
