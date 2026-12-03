import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Avatar from '../ui/Avatar'
import Button from '../ui/Button'
import { MAX_MESSAGE_LENGTH } from '../../lib/messages'

// One open conversation and its send box (MSG-04), used by the chat dock and the Messages page.
//
//   conversation  - one entry from useMessages().conversations
//   myId          - the signed-in user's id (my messages sit on the right)
//   onSend(body)  - returns Promise<{ error }>; the box clears only when it worked
//   onBack        - optional; shows a "Back" button (the dock uses it to return to the list)
//   initialDraft  - optional starting text (for example from "Make an offer")
//
// Give it key={conversation.key} so switching conversations starts with a fresh box.
export default function ConversationThread({ conversation, myId, onSend, onBack, initialDraft = '' }) {
  const [text, setText] = useState(initialDraft)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const endRef = useRef(null)

  const name = conversation.otherUser?.first_name ?? 'Husky'
  const messageCount = conversation.messages.length

  // Keep the newest message in view.
  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'end' })
  }, [messageCount])

  // Only a listing we know was deleted blocks sending; while it loads you can already type and send.
  const listingRemoved = !conversation.listing && conversation.listingStatus !== 'loading'
  const canSend = text.trim().length > 0 && !sending && !listingRemoved

  async function handleSend() {
    if (!canSend) return
    setSending(true)
    setError('')
    const { error: sendError } = await onSend(text)
    setSending(false)
    if (sendError) {
      setError(sendError.message)
      return
    }
    setText('')
  }

  function handleKeyDown(event) {
    // Enter sends; Shift+Enter makes a new line.
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      handleSend()
    }
  }

  return (
    <section className="chat-thread" aria-label={`Conversation with ${name}`}>
      <header className="chat-thread__header">
        {onBack && (
          <button type="button" className="chat-icon-button" onClick={onBack} aria-label="Back to conversations">
            ‹
          </button>
        )}
        <Avatar url={conversation.otherUser?.avatar_url} name={name} size={36} />
        <div className="chat-thread__who">
          <strong>{name}</strong>
          {conversation.listing ? (
            <Link to={`/listing/${conversation.listing.id}`}>{conversation.listing.title}</Link>
          ) : (
            <span>{listingRemoved ? 'Listing removed' : 'Loading item...'}</span>
          )}
        </div>
      </header>

      <ol className="chat-thread__messages">
        {messageCount === 0 && (
          <li className="chat-thread__hint">Say hi to {name} and ask about the item. Messages stay in HuskyExchange.</li>
        )}
        {conversation.messages.map((message) => {
          const mine = message.sender_id === myId
          return (
            <li key={message.id} className={mine ? 'chat-bubble chat-bubble--mine' : 'chat-bubble'}>
              <p>{message.body}</p>
              <time dateTime={message.created_at}>{formatTime(message.created_at)}</time>
            </li>
          )
        })}
        <li ref={endRef} aria-hidden="true" />
      </ol>

      <form
        className="chat-compose"
        onSubmit={(event) => {
          event.preventDefault()
          handleSend()
        }}
      >
        <label className="visually-hidden" htmlFor={`chat-box-${conversation.key}`}>
          Message {name}
        </label>
        <textarea
          id={`chat-box-${conversation.key}`}
          rows={2}
          maxLength={MAX_MESSAGE_LENGTH}
          placeholder={`Message ${name}`}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={handleKeyDown}
          disabled={listingRemoved}
        />
        <div className="chat-compose__footer">
          <small className="form-help">
            {text.length}/{MAX_MESSAGE_LENGTH}
          </small>
          <Button type="submit" size="sm" disabled={!canSend}>
            {sending ? 'Sending...' : 'Send'}
          </Button>
        </div>
        {error && (
          <p className="form-message" role="alert">
            {error}
          </p>
        )}
      </form>
    </section>
  )
}

// "3:05 PM" for today, "Dec 1" for older messages.
function formatTime(iso) {
  const date = new Date(iso)
  const today = new Date()
  const sameDay = date.toDateString() === today.toDateString()
  return sameDay
    ? date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : date.toLocaleDateString([], { month: 'short', day: 'numeric' })
}
