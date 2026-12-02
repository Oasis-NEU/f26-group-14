// SEC-08: smoke test for the Terms page. It must always show the two safety rules
// that protect buyers: pay in person only, and never prepay.
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Terms from './terms'

// Terms uses TopNav and Link, so it needs a router around it.
function renderTerms(session) {
  return render(
    <MemoryRouter initialEntries={['/terms']}>
      <Terms session={session} />
    </MemoryRouter>,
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
