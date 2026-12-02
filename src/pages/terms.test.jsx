// SEC-08: smoke test for the Terms page. It must always show the two safety rules
// that protect buyers: pay in person only, and never prepay.
import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithSession } from '../test/renderWithSession'
import { MemoryRouter } from 'react-router-dom'
import Terms from './terms'

// DS-03: TopNav now shows Austin's account menu (ProfileMenu), which loads the user's name from
// Supabase. Use the shared fake Supabase so this test never needs a real database or a .env.
const mock = vi.hoisted(() => ({ supabase: null }))
vi.mock('../lib/supabase', async () => {
  const { createSupabaseMock } = await import('../test/supabaseMock')
  mock.supabase = createSupabaseMock()
  return { supabase: mock.supabase }
})

// Terms uses TopNav and Link, so it needs a router around it.
function renderTerms(session) {
  return renderWithSession(
    <MemoryRouter initialEntries={['/terms']}>
      <Terms />
    </MemoryRouter>,
    { session },
  )
}

const fakeSession = { user: { id: 'user-123', email: 'husky@northeastern.edu' } }

describe.each([
  ['a guest', null],
  ['a signed-in user', fakeSession],
])('Terms page for %s', (_label, session) => {
  it('shows the in-person-only payment rule', () => {
    renderTerms(session)

    expect(screen.getByRole('heading', { name: 'In-person payment only' })).toBeInTheDocument()
    expect(screen.getByText(/pay in person only/i)).toBeInTheDocument()
  })

  it('shows the never-prepay rule', () => {
    renderTerms(session)

    expect(screen.getByText(/never pay before you meet/i)).toBeInTheDocument()
    expect(screen.getByText(/never prepay/i)).toBeInTheDocument()
  })
})
