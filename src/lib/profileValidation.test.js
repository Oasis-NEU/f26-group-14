// SET-02/03/04: tests for the Settings validation and payload helpers.
// Required tests: the SET-02..04 row of docs/workflow/testing.md.
// These are pure functions (no Supabase, no React), so the tests just call them.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { todayISO, toProfileExtrasPayload, validateProfileExtras } from './profileValidation'

// Everything blank = "nothing set", which is always valid.
const blank = { moveOutDate: '', venmoHandle: '', zelleContact: '', paymentLinkUrl: '' }
const TODAY = '2026-12-02'

describe('todayISO', () => {
  afterEach(() => vi.useRealTimers())

  it("returns today's LOCAL date as YYYY-MM-DD (pinned clock)", () => {
    // Late evening: in UTC this is already the next day, but the student's calendar says the 2nd.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 2, 23, 30)) // months start at 0, so 11 = December
    expect(todayISO()).toBe('2026-12-02')
  })

  it('pads single-digit months and days', () => {
    expect(todayISO(new Date(2027, 0, 5))).toBe('2027-01-05')
  })
})

describe('validateProfileExtras', () => {
  it('accepts all fields blank', () => {
    expect(validateProfileExtras(blank, TODAY)).toBe('')
  })

  it('accepts good values in every field', () => {
    expect(validateProfileExtras({
      moveOutDate: '2027-05-01',
      venmoHandle: '@Paws_Husky-2',
      zelleContact: 'paws@northeastern.edu',
      paymentLinkUrl: 'https://buy.stripe.com/test_abc123',
    }, TODAY)).toBe('')
  })

  describe('move-out date (SET-02)', () => {
    it('rejects a date in the past', () => {
      expect(validateProfileExtras({ ...blank, moveOutDate: '2026-12-01' }, TODAY))
        .toBe("Move-out date can't be in the past. Pick a new date or clear it.")
    })

    it('accepts today', () => {
      expect(validateProfileExtras({ ...blank, moveOutDate: TODAY }, TODAY)).toBe('')
    })

    it('uses the real clock when no date is passed (pinned)', () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2026, 11, 2, 9, 0))
      expect(validateProfileExtras({ ...blank, moveOutDate: '2026-12-01' })).not.toBe('')
      expect(validateProfileExtras({ ...blank, moveOutDate: '2026-12-03' })).toBe('')
      vi.useRealTimers()
    })
  })

  describe('Venmo handle (SET-03)', () => {
    const VENMO_ERROR = 'Venmo handle can only use letters, numbers, - and _ (up to 30 characters).'

    it.each(['paws', '@paws', 'Paws_Husky-2', 'a'.repeat(30), '  @paws  '])('accepts %j', (handle) => {
      expect(validateProfileExtras({ ...blank, venmoHandle: handle }, TODAY)).toBe('')
    })

    it.each(['has space', 'bad!handle', '@', '@@paws', 'a'.repeat(31), 'paws.husky'])('rejects %j', (handle) => {
      expect(validateProfileExtras({ ...blank, venmoHandle: handle }, TODAY)).toBe(VENMO_ERROR)
    })
  })

  describe('Zelle (SET-03)', () => {
    it('rejects more than 100 characters', () => {
      expect(validateProfileExtras({ ...blank, zelleContact: 'a'.repeat(101) }, TODAY))
        .toBe('Zelle email or phone must be 100 characters or fewer.')
    })

    it('accepts a phone number', () => {
      expect(validateProfileExtras({ ...blank, zelleContact: '(617) 555-0100' }, TODAY)).toBe('')
    })
  })

  describe('payment link (SET-03)', () => {
    const LINK_ERROR = 'Payment link must be a full https:// address, like https://buy.stripe.com/...'

    it.each([
      'http://pay.example/me',
      'javascript:alert(1)',
      'buy.stripe.com/abc',
      'https://',
      'https://pay.example/a b',
      'ftp://pay.example',
    ])('rejects %j', (url) => {
      expect(validateProfileExtras({ ...blank, paymentLinkUrl: url }, TODAY)).toBe(LINK_ERROR)
    })

    it('rejects more than 500 characters', () => {
      const url = `https://pay.example/${'a'.repeat(500)}`
      expect(validateProfileExtras({ ...blank, paymentLinkUrl: url }, TODAY))
        .toBe('Payment link must be 500 characters or fewer.')
    })

    it('accepts an https:// link with surrounding spaces', () => {
      expect(validateProfileExtras({ ...blank, paymentLinkUrl: '  https://buy.stripe.com/x  ' }, TODAY)).toBe('')
    })
  })
})

describe('toProfileExtrasPayload', () => {
  it('turns blanks into null and keeps the notification switches', () => {
    expect(toProfileExtrasPayload({
      ...blank, notifyNewMessages: true, notifyReminders: false,
    })).toEqual({
      move_out_date: null,
      venmo_handle: null,
      zelle_contact: null,
      payment_link_url: null,
      notify_new_messages: true,
      notify_reminders: false,
    })
  })

  it('trims every text field and saves the Venmo handle without its @', () => {
    expect(toProfileExtrasPayload({
      moveOutDate: '2027-05-01',
      venmoHandle: '  @paws_husky ',
      zelleContact: ' paws@northeastern.edu ',
      paymentLinkUrl: ' https://buy.stripe.com/x ',
      notifyNewMessages: false,
      notifyReminders: true,
    })).toEqual({
      move_out_date: '2027-05-01',
      venmo_handle: 'paws_husky',
      zelle_contact: 'paws@northeastern.edu',
      payment_link_url: 'https://buy.stripe.com/x',
      notify_new_messages: false,
      notify_reminders: true,
    })
  })
})
