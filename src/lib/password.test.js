// AUTH-02 / AUTH-07: the one password rule the whole site uses. It matches Supabase Auth's
// settings (Authentication → Providers → Email): at least 8 characters, with at least one
// letter and one digit ("Letters and digits"). Supabase enforces it too; the forms check it
// first so people get a clear message instead of a generic "weak password" error.
import { describe, expect, it } from 'vitest'
import { MIN_PASSWORD_LENGTH, passwordProblem } from './password'

describe('passwordProblem', () => {
  it('accepts 8+ characters with a letter and a digit', () => {
    expect(passwordProblem('husky2026')).toBe('')
    expect(passwordProblem('A1bcdefg')).toBe('')
  })

  it('rejects anything shorter than 8 characters', () => {
    expect(MIN_PASSWORD_LENGTH).toBe(8)
    expect(passwordProblem('abc1234')).toBe('Password must be at least 8 characters.')
  })

  it('rejects a password with no digit', () => {
    expect(passwordProblem('abcdefgh')).toBe('Password must include at least one letter and one number.')
  })

  it('rejects a password with no letter', () => {
    expect(passwordProblem('12345678')).toBe('Password must include at least one letter and one number.')
  })

  it('checks length first, so a short password gets the length message', () => {
    expect(passwordProblem('abc')).toBe('Password must be at least 8 characters.')
  })

  it('can name the field, e.g. "New password"', () => {
    expect(passwordProblem('abc', 'New password')).toBe('New password must be at least 8 characters.')
    expect(passwordProblem('abcdefgh', 'New password')).toBe('New password must include at least one letter and one number.')
  })
})
