// useAsyncAction (Austin, DS-03): ties a button to the request it starts. Every button that talks
// to Supabase uses it (Sell, Settings, sign in, Mark sold, ...), so a double-click must never send
// the same request twice, and a failed request must never leave a button stuck on "Saving...".
import { describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import useAsyncAction from './useAsyncAction'

// A promise we finish by hand, so the test controls when the "request" ends.
function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('useAsyncAction', () => {
  it('is pending exactly while the action runs, and passes arguments and the result through', async () => {
    const request = deferred()
    const action = vi.fn(() => request.promise)
    const { result } = renderHook(() => useAsyncAction(action))
    expect(result.current[1]).toBe(false)

    let returned
    act(() => {
      returned = result.current[0]('listing-7')
    })
    expect(action).toHaveBeenCalledWith('listing-7')
    expect(result.current[1]).toBe(true)

    await act(async () => {
      request.resolve('saved')
      await returned
    })
    expect(await returned).toBe('saved')
    expect(result.current[1]).toBe(false)
  })

  it('ignores a second click while the first request is still running', async () => {
    const request = deferred()
    const action = vi.fn(() => request.promise)
    const { result } = renderHook(() => useAsyncAction(action))

    let first
    let second
    act(() => {
      // Both clicks land before React re-renders, like a fast double-click.
      first = result.current[0]()
      second = result.current[0]()
    })
    expect(action).toHaveBeenCalledTimes(1)
    expect(await second).toBeUndefined()

    await act(async () => {
      request.resolve()
      await first
    })
    // Once it's done, the button works again.
    act(() => {
      result.current[0]()
    })
    expect(action).toHaveBeenCalledTimes(2)
  })

  it('stops being pending even when the action throws', async () => {
    const action = vi.fn(() => Promise.reject(new Error('network down')))
    const { result } = renderHook(() => useAsyncAction(action))

    await act(async () => {
      await expect(result.current[0]()).rejects.toThrow('network down')
    })
    expect(result.current[1]).toBe(false)
  })
})
