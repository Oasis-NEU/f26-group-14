// SET-01: when Settings saves the profile, other parts of the page (the account menu in the nav)
// should update right away, without a reload.
import { describe, expect, it, vi } from 'vitest'
import { announceProfileUpdate, onProfileUpdate } from './profileEvents'

describe('profile update events', () => {
  it('tells every listener what changed', () => {
    const listener = vi.fn()
    const stop = onProfileUpdate(listener)

    announceProfileUpdate({ avatar_url: 'https://example.com/new.png' })

    expect(listener).toHaveBeenCalledWith({ avatar_url: 'https://example.com/new.png' })
    stop()
  })

  it('stops calling a listener after it unsubscribes', () => {
    const listener = vi.fn()
    const stop = onProfileUpdate(listener)
    stop()

    announceProfileUpdate({ first_name: 'Paws' })

    expect(listener).not.toHaveBeenCalled()
  })
})
