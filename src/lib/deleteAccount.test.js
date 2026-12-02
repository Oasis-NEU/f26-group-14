// SET-05: tests for the deleteAccount() helper.
// The real Supabase client is replaced by the shared fake from src/test/supabaseMock.js,
// so these tests never touch the real database or delete a real account.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { deleteAccount } from './deleteAccount'

const mock = vi.hoisted(() => ({ supabase: null }))
vi.mock('./supabase', async () => {
  const { createSupabaseMock } = await import('../test/supabaseMock')
  mock.supabase = createSupabaseMock()
  // The shared mock has no `functions` part yet, so we add the one method we need here.
  mock.supabase.functions = { invoke: vi.fn() }
  return { supabase: mock.supabase }
})

beforeEach(() => {
  vi.clearAllMocks()
  mock.supabase.functions.invoke.mockResolvedValue({ data: { deleted: true }, error: null })
})

describe('deleteAccount', () => {
  it('calls the delete-account Edge Function with POST and no user id', async () => {
    await deleteAccount()

    expect(mock.supabase.functions.invoke).toHaveBeenCalledTimes(1)
    // Only the method is sent. The function works out WHO to delete from the login token,
    // so there is deliberately no body with a user id in it.
    expect(mock.supabase.functions.invoke).toHaveBeenCalledWith('delete-account', { method: 'POST' })
  })

  it('signs out locally after a successful delete and returns no error', async () => {
    const result = await deleteAccount()

    expect(result).toEqual({ error: null })
    expect(mock.supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
  })

  it('returns the message from the function and does not sign out when the delete fails', async () => {
    // supabase-js gives back the raw Response in error.context when the function answers 4xx/5xx.
    const response = new Response(JSON.stringify({ error: 'Could not delete your account.' }), { status: 500 })
    mock.supabase.functions.invoke.mockResolvedValue({
      data: null,
      error: { message: 'Edge Function returned a non-2xx status code', context: response },
    })

    const result = await deleteAccount()

    expect(result).toEqual({ error: { message: 'Could not delete your account.' } })
    expect(mock.supabase.auth.signOut).not.toHaveBeenCalled()
  })

  it('falls back to the supabase-js message when the error has no JSON body', async () => {
    mock.supabase.functions.invoke.mockResolvedValue({
      data: null,
      error: { message: 'Failed to send a request to the Edge Function' },
    })

    const result = await deleteAccount()

    expect(result).toEqual({ error: { message: 'Failed to send a request to the Edge Function' } })
    expect(mock.supabase.auth.signOut).not.toHaveBeenCalled()
  })
})
