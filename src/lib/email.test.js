// AUTH-02: only Northeastern addresses may sign up. The real check is on the server
// (Sanket's auth hook, AUTH-03); this one gives the student a quick message in the form.
import { describe, expect, it } from 'vitest'
import { isAllowedEmail } from './email'

describe('isAllowedEmail', () => {
  it('accepts a Northeastern address', () => {
    expect(isAllowedEmail('a@northeastern.edu')).toBe(true)
  })

  it('accepts it in any upper or lower case', () => {
    expect(isAllowedEmail('A@NorthEastern.EDU')).toBe(true)
  })

  it('ignores spaces before and after the address', () => {
    expect(isAllowedEmail('  a@northeastern.edu  ')).toBe(true)
  })

  it('rejects a Gmail address', () => {
    expect(isAllowedEmail('a@gmail.com')).toBe(false)
  })

  it('rejects a look-alike domain that only starts with northeastern.edu', () => {
    expect(isAllowedEmail('a@northeastern.edu.evil.com')).toBe(false)
  })

  it('rejects a look-alike domain that only ends with northeastern.edu', () => {
    expect(isAllowedEmail('a@evilnortheastern.edu')).toBe(false)
  })

  it('rejects an empty string', () => {
    expect(isAllowedEmail('')).toBe(false)
  })
})
