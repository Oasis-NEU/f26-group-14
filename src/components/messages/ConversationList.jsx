import Avatar from '../ui/Avatar'

// The list of your conversations (MSG-04), used by the chat dock and the Messages page.
// Each row: the other person, the item, the last message, and an unread count.
//
//   conversations - from useMessages() (src/lib/messagesContext.jsx)
//   activeKey     - the open conversation's key, highlighted
//   onSelect(key) - called when a row is clicked
//   compact       - smaller rows for the dock
export default function ConversationList({ conversations, activeKey, onSelect, compact = false }) {
  if (!conversations.length) {
    return (
      <p className="chat-empty">
        No messages yet. Find something you like and tap <strong>Message seller</strong>.
      </p>
    )
  }

  return (
    <ul className={compact ? 'chat-list chat-list--compact' : 'chat-list'}>
      {conversations.map((conversation) => {
        const name = conversation.otherUser?.first_name ?? 'Husky'
        const preview = conversation.lastMessage?.body ?? 'New conversation'
        const isActive = conversation.key === activeKey
        return (
          <li key={conversation.key}>
            <button
              type="button"
              className={isActive ? 'chat-row chat-row--active' : 'chat-row'}
              aria-current={isActive ? 'true' : undefined}
              onClick={() => onSelect(conversation.key)}
            >
              <Avatar url={conversation.otherUser?.avatar_url} name={name} size={compact ? 36 : 44} />
              <span className="chat-row__text">
                <span className="chat-row__name">{name}</span>
                <span className="chat-row__item">{itemLabel(conversation)}</span>
                <span className="chat-row__preview">{preview}</span>
              </span>
              {conversation.unread > 0 && (
                <span className="chat-badge" aria-label={`${conversation.unread} unread`}>
                  {conversation.unread}
                </span>
              )}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

// The item's title, or why there isn't one.
function itemLabel(conversation) {
  if (conversation.listing) return conversation.listing.title
  return conversation.listingStatus === 'loading' ? 'Loading...' : 'Listing removed'
}
