// MSG-04: one open conversation with a send box, shared by the chat dock and the Messages page.
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import ConversationThread from './ConversationThread'

// Never load the real Supabase client in tests (CI has no .env, so it would throw).
vi.mock('../../lib/supabase', async () => {
  const { createSupabaseMock } = await import('../../test/supabaseMock')
  return { supabase: createSupabaseMock() }
})

const ME = 'me'
const conversation = {
  key: '5:o1',
  listingId: 5,
  otherUserId: 'o1',
  listing: { id: 5, title: 'Mini fridge' },
  otherUser: { id: 'o1', first_name: 'Paws', avatar_url: null },
  messages: [
    { id: 1, sender_id: 'o1', recipient_id: ME, body: 'Is it still available?', created_at: '2026-12-02T12:00:00Z' },
    { id: 2, sender_id: ME, recipient_id: 'o1', body: 'Yes! Snell at 3?', created_at: '2026-12-02T12:05:00Z' },
  ],
  unread: 0,
}

function renderThread(props = {}) {
  const onSend = props.onSend ?? vi.fn(() => Promise.resolve({ error: null }))
  render(
    <MemoryRouter>
      <ConversationThread conversation={conversation} myId={ME} onSend={onSend} {...props} />
    </MemoryRouter>,
  )
  return { onSend, box: screen.getByRole('textbox', { name: /Message Paws/ }) }
}

describe('ConversationThread', () => {
  it('shows the item, the other person, and both sides of the chat', () => {
    renderThread()

    expect(screen.getByRole('link', { name: 'Mini fridge' })).toHaveAttribute('href', '/listing/5')
    expect(screen.getByText('Is it still available?').closest('.chat-bubble')).not.toHaveClass('chat-bubble--mine')
    expect(screen.getByText('Yes! Snell at 3?').closest('.chat-bubble')).toHaveClass('chat-bubble--mine')
  })

  it("won't send a message that is only spaces", async () => {
    const { box } = renderThread()

    await userEvent.type(box, '   ')

    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()
  })

  it('sends the message and clears the box', async () => {
    const { onSend, box } = renderThread()

    await userEvent.type(box, 'See you then')
    await userEvent.click(screen.getByRole('button', { name: 'Send' }))

    expect(onSend).toHaveBeenCalledWith('See you then')
    expect(box).toHaveValue('')
  })

  it('keeps the text and shows the error when sending fails', async () => {
    const { box } = renderThread({ onSend: vi.fn(() => Promise.resolve({ error: { message: 'nope' } })) })

    await userEvent.type(box, 'hello')
    await userEvent.click(screen.getByRole('button', { name: 'Send' }))

    expect(await screen.findByText('nope')).toBeInTheDocument()
    expect(box).toHaveValue('hello')
  })

  it('sends on Enter and adds a new line on Shift+Enter', async () => {
    const { onSend, box } = renderThread()

    await userEvent.type(box, 'line one{Shift>}{Enter}{/Shift}line two')
    expect(onSend).not.toHaveBeenCalled()

    await userEvent.type(box, '{Enter}')
    expect(onSend).toHaveBeenCalledWith('line one\nline two')
  })

  it('starts with the draft when one is given', () => {
    const { box } = renderThread({ initialDraft: 'Would you take $40?' })

    expect(box).toHaveValue('Would you take $40?')
  })

  it('lets you type while the item is still loading', () => {
    render(
      <MemoryRouter>
        <ConversationThread
          conversation={{ ...conversation, listing: null, listingStatus: 'loading' }}
          myId={ME}
          onSend={vi.fn()}
        />
      </MemoryRouter>,
    )

    expect(screen.getByText('Loading item...')).toBeInTheDocument()
    expect(screen.queryByText('Listing removed')).not.toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: /Message Paws/ })).toBeEnabled()
  })

  it("can't send about a listing that was removed", () => {
    render(
      <MemoryRouter>
        <ConversationThread
          conversation={{ ...conversation, listing: null, listingStatus: 'missing' }}
          myId={ME}
          onSend={vi.fn()}
        />
      </MemoryRouter>,
    )

    expect(screen.getByText('Listing removed')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: /Message Paws/ })).toBeDisabled()
  })

  it('shows how many characters are left', async () => {
    const { box } = renderThread()

    await userEvent.type(box, 'hi')

    expect(screen.getByText('2/1000')).toBeInTheDocument()
  })
})
