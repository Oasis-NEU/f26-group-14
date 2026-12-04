// MSG-04: the nav shows a Messages link with your unread count when you're signed in.
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { TestSessionProvider } from '../../test/renderWithSession'
import { MessagesContext } from '../../lib/messagesContext'
import TopNav from './TopNav'

// Never load the real Supabase client in tests (CI has no .env, so it would throw).
vi.mock('../../lib/supabase', async () => {
  const { createSupabaseMock } = await import('../../test/supabaseMock')
  return { supabase: createSupabaseMock() }
})

vi.mock('./ProfileMenu', () => ({ default: () => null }))

function renderNav(session, unreadCount = 0) {
  render(
    <MemoryRouter>
      <TestSessionProvider session={session}>
        <MessagesContext.Provider value={{ unreadCount, conversations: [] }}>
          <TopNav />
        </MessagesContext.Provider>
      </TestSessionProvider>
    </MemoryRouter>,
  )
}

describe('TopNav messages link', () => {
  it('shows Messages with the unread count for a signed-in user', () => {
    renderNav({ user: { id: 'me' } }, 2)

    const link = screen.getByRole('link', { name: /Messages/ })
    expect(link).toHaveAttribute('href', '/messages')
    expect(link).toHaveTextContent('2')
  })

  it('shows no count when everything is read', () => {
    renderNav({ user: { id: 'me' } }, 0)

    expect(screen.getByRole('link', { name: 'Messages' })).toBeInTheDocument()
  })

  it('hides Messages from guests', () => {
    renderNav(null)

    expect(screen.queryByRole('link', { name: /Messages/ })).not.toBeInTheDocument()
  })
})
