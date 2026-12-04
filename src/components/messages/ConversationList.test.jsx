// MSG-04: the list of conversations, shared by the chat dock and the Messages page.
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ConversationList from './ConversationList'

const conversation = {
  key: '5:o1',
  listingId: 5,
  otherUserId: 'o1',
  listing: { id: 5, title: 'Mini fridge' },
  otherUser: { id: 'o1', first_name: 'Paws', avatar_url: null },
  messages: [{ id: 1, body: 'Is it still available?' }],
  lastMessage: { id: 1, body: 'Is it still available?' },
  unread: 2,
}

describe('ConversationList', () => {
  it('shows who, which item, the last message, and the unread count', () => {
    render(<ConversationList conversations={[conversation]} activeKey={null} onSelect={() => {}} />)

    expect(screen.getByText('Paws')).toBeInTheDocument()
    expect(screen.getByText('Mini fridge')).toBeInTheDocument()
    expect(screen.getByText('Is it still available?')).toBeInTheDocument()
    expect(screen.getByLabelText('2 unread')).toHaveTextContent('2')
  })

  it('opens a conversation when you click it', async () => {
    const onSelect = vi.fn()
    render(<ConversationList conversations={[conversation]} activeKey={null} onSelect={onSelect} />)

    await userEvent.click(screen.getByRole('button', { name: /Paws/ }))

    expect(onSelect).toHaveBeenCalledWith('5:o1')
  })

  it('says when the listing was removed', () => {
    render(
      <ConversationList conversations={[{ ...conversation, listing: null }]} activeKey={null} onSelect={() => {}} />,
    )

    expect(screen.getByText('Listing removed')).toBeInTheDocument()
  })

  it('says the item is loading rather than removed while details load', () => {
    render(
      <ConversationList
        conversations={[{ ...conversation, listing: null, listingStatus: 'loading' }]}
        activeKey={null}
        onSelect={() => {}}
      />,
    )

    expect(screen.getByText('Loading...')).toBeInTheDocument()
    expect(screen.queryByText('Listing removed')).not.toBeInTheDocument()
  })

  it('labels a brand-new conversation', () => {
    render(
      <ConversationList
        conversations={[{ ...conversation, messages: [], lastMessage: null, unread: 0 }]}
        activeKey={null}
        onSelect={() => {}}
      />,
    )

    expect(screen.getByText('New conversation')).toBeInTheDocument()
    expect(screen.queryByLabelText(/unread/)).not.toBeInTheDocument()
  })

  it('tells you how to start when there are no conversations', () => {
    render(<ConversationList conversations={[]} activeKey={null} onSelect={() => {}} />)

    expect(screen.getByText(/No messages yet/)).toBeInTheDocument()
  })
})
