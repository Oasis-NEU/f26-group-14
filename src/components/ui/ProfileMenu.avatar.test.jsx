// The top-right circle shows the user's own profile picture once they've uploaded one, and
// switches to a new picture as soon as Settings saves it (no reload, no page change).
import { describe, expect, it, vi } from 'vitest'
import { act, screen } from '@testing-library/react'
import { renderWithSession } from '../../test/renderWithSession'
import { MemoryRouter } from 'react-router-dom'
import ProfileMenu from './ProfileMenu'
import { announceProfileUpdate } from '../../lib/profileEvents'

const mock = vi.hoisted(() => ({ supabase: null }))
vi.mock('../../lib/supabase', async () => {
  const { createSupabaseMock } = await import('../../test/supabaseMock')
  mock.supabase = createSupabaseMock()
  return { supabase: mock.supabase }
})

const session = { user: { id: 'user-1', email: 'husky@northeastern.edu' } }

function renderMenu(profile) {
  mock.supabase.query.maybeSingle.mockResolvedValueOnce({ data: profile, error: null })
  renderWithSession(
    <MemoryRouter>
      <ProfileMenu />
    </MemoryRouter>,
    { session: session },
  )
}

describe('ProfileMenu avatar', () => {
  it("shows the user's profile picture in the top-right circle", async () => {
    renderMenu({ first_name: 'Paws', last_name: null, avatar_url: 'https://cdn.example/old.png' })

    expect(await screen.findByAltText('Your profile')).toHaveAttribute('src', 'https://cdn.example/old.png')
  })

  it('switches to the new picture right after Settings saves it', async () => {
    renderMenu({ first_name: 'Paws', last_name: null, avatar_url: 'https://cdn.example/old.png' })
    await screen.findByAltText('Your profile')

    act(() => announceProfileUpdate({ avatar_url: 'https://cdn.example/new.png?v=2' }))

    expect(screen.getByAltText('Your profile')).toHaveAttribute('src', 'https://cdn.example/new.png?v=2')
  })

  it('shows the picture for someone who uploads their first one', async () => {
    renderMenu({ first_name: 'Paws', last_name: null, avatar_url: null })
    await vi.waitFor(() => expect(mock.supabase.query.maybeSingle).toHaveBeenCalled())
    expect(screen.queryByAltText('Your profile')).not.toBeInTheDocument()

    act(() => announceProfileUpdate({ avatar_url: 'https://cdn.example/first.png' }))

    expect(screen.getByAltText('Your profile')).toHaveAttribute('src', 'https://cdn.example/first.png')
  })
})
