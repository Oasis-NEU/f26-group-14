// AUTH-04: tests for AuthProvider and useSession (src/lib/auth.jsx).
// Supabase is replaced by the shared fake client from src/test/supabaseMock.js,
// so these tests never touch the real auth server.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { AuthProvider, useSession } from './auth'
// Importing the (mocked) client makes sure the vi.mock factory below has run,
// so mock.supabase is ready before the first test uses it.
import './supabase'

const mock = vi.hoisted(() => ({ supabase: null }))
vi.mock('./supabase', async () => {
  const { createSupabaseMock } = await import('../test/supabaseMock')
  mock.supabase = createSupabaseMock()
  return { supabase: mock.supabase }
})

// renderHook runs useSession inside a tiny test component. The wrapper puts
// that component inside <AuthProvider>, the same way main.jsx will.
function renderUseSession() {
  return renderHook(() => useSession(), { wrapper: AuthProvider })
}

const fakeSession = { access_token: 'test-token', user: { id: 'user-1' } }

describe('useSession', () => {
  // Forget calls recorded by earlier tests, so each test only sees its own.
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('starts loading, then gives the session from getSession', async () => {
    mock.supabase.auth.getSession.mockResolvedValueOnce({
      data: { session: fakeSession },
      error: null,
    })

    const { result } = renderUseSession()

    // Before getSession answers, we don't know yet whether anyone is signed in.
    expect(result.current).toEqual({ session: null, loading: true })

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.session).toEqual(fakeSession)
  })

  it('updates the session on SIGNED_IN and SIGNED_OUT events', async () => {
    const { result } = renderUseSession()
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.session).toBeNull()

    // Grab the callback AuthProvider handed to onAuthStateChange, and call it
    // the way Supabase would when someone signs in or out.
    const onChange = mock.supabase.auth.onAuthStateChange.mock.lastCall[0]

    act(() => onChange('SIGNED_IN', fakeSession))
    expect(result.current.session).toEqual(fakeSession)

    act(() => onChange('SIGNED_OUT', null))
    expect(result.current.session).toBeNull()
  })

  it('keeps a sign-out that arrives before getSession answers', async () => {
    // Make getSession slow: it only answers when we call answerGetSession().
    let answerGetSession
    mock.supabase.auth.getSession.mockReturnValueOnce(
      new Promise((resolve) => { answerGetSession = resolve }),
    )

    const { result } = renderUseSession()
    const onChange = mock.supabase.auth.onAuthStateChange.mock.lastCall[0]

    // The user signs out while getSession is still waiting...
    act(() => onChange('SIGNED_OUT', null))
    // ...then getSession answers with the old, now stale, session.
    await act(async () => answerGetSession({ data: { session: fakeSession }, error: null }))

    // The newer sign-out must win: nobody is signed in.
    expect(result.current).toEqual({ session: null, loading: false })
  })

  it('unsubscribes from auth changes on unmount', async () => {
    const unsubscribe = vi.fn()
    mock.supabase.auth.onAuthStateChange.mockReturnValueOnce({
      data: { subscription: { unsubscribe } },
    })

    const { result, unmount } = renderUseSession()
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(unsubscribe).not.toHaveBeenCalled()

    unmount()

    expect(unsubscribe).toHaveBeenCalledTimes(1)
  })

  it('throws a clear error when used outside AuthProvider', () => {
    // React logs the thrown error to the console; hide that noise for this test.
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() => renderHook(() => useSession())).toThrow(/inside <AuthProvider>/)

    spy.mockRestore()
  })
})
