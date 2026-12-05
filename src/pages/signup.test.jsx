// AUTH-02 (TEST-01 backfill): the sign-up form.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import SignUp from './signup'
import { pickOption } from '../test/pickOption'

const mock = vi.hoisted(() => ({ supabase: null }))
vi.mock('../lib/supabase', async () => {
  const { createSupabaseMock } = await import('../test/supabaseMock')
  mock.supabase = createSupabaseMock()
  return { supabase: mock.supabase }
})

// Forget the calls from the previous test, so "called once" means once in this test.
beforeEach(() => {
  vi.clearAllMocks()
})

const VALID = {
  firstName: 'Paws',
  lastName: 'Husky',
  campus: 'Boston',
  email: 'paws@northeastern.edu',
  password: 'goodpass123',
  confirm: 'goodpass123',
}

// Fills in the form (any field set to '' is left empty) and clicks "Create account".
async function fillAndSubmit(overrides = {}) {
  const v = { ...VALID, ...overrides }
  const user = userEvent.setup()
  render(
    <MemoryRouter>
      <SignUp />
    </MemoryRouter>,
  )
  if (v.firstName) await user.type(screen.getByLabelText(/^first name/i), v.firstName)
  if (v.lastName) await user.type(screen.getByLabelText(/^last name/i), v.lastName)
  if (v.campus) await pickOption(user, /^campus/i, v.campus)
  if (v.email) await user.type(screen.getByLabelText(/^northeastern email/i), v.email)
  if (v.password) await user.type(screen.getByLabelText(/^password/i), v.password)
  if (v.confirm) await user.type(screen.getByLabelText(/^confirm password/i), v.confirm)
  await user.click(screen.getByRole('button', { name: 'Create account' }))
}

describe('Sign up', () => {
  describe("doesn't call signUp when the form is wrong", () => {
    it('rejects an email that is not @northeastern.edu', async () => {
      await fillAndSubmit({ email: 'paws@gmail.com' })
      expect(screen.getByText('Please use your Northeastern email address.')).toBeInTheDocument()
      expect(mock.supabase.auth.signUp).not.toHaveBeenCalled()
    })

    it('rejects a password under 8 characters', async () => {
      await fillAndSubmit({ password: 'short12', confirm: 'short12' })
      expect(screen.getByText('Password must be at least 8 characters.')).toBeInTheDocument()
      expect(mock.supabase.auth.signUp).not.toHaveBeenCalled()
    })

    it('rejects a password without a number (Supabase requires letters and digits)', async () => {
      await fillAndSubmit({ password: 'abcdefgh', confirm: 'abcdefgh' })
      expect(screen.getByText('Password must include at least one letter and one number.')).toBeInTheDocument()
      expect(mock.supabase.auth.signUp).not.toHaveBeenCalled()
    })

    it("rejects passwords that don't match", async () => {
      await fillAndSubmit({ confirm: 'differentpassword' })
      expect(screen.getByText("Passwords don't match.")).toBeInTheDocument()
      expect(mock.supabase.auth.signUp).not.toHaveBeenCalled()
    })

    it('rejects a missing first name', async () => {
      await fillAndSubmit({ firstName: '' })
      expect(screen.getByText('Please enter your first name.')).toBeInTheDocument()
      expect(mock.supabase.auth.signUp).not.toHaveBeenCalled()
    })
  })

  it('calls signUp once with first name, last name and campus in options.data', async () => {
    await fillAndSubmit({ email: 'Paws@Northeastern.edu' })
    expect(mock.supabase.auth.signUp).toHaveBeenCalledTimes(1)
    expect(mock.supabase.auth.signUp).toHaveBeenCalledWith({
      email: 'paws@northeastern.edu',
      password: 'goodpass123',
      options: { data: { first_name: 'Paws', last_name: 'Husky', campus: 'Boston' } },
    })
  })

  it('shows the code step after a successful sign-up', async () => {
    mock.supabase.auth.signUp.mockResolvedValueOnce({
      data: { user: { id: 'u1', identities: [{ id: 'i1' }] } },
      error: null,
    })
    await fillAndSubmit()
    expect(await screen.findByRole('heading', { name: 'Verify your email' })).toBeInTheDocument()
    expect(screen.getByText('paws@northeastern.edu')).toBeInTheDocument()
    expect(screen.getByLabelText(/^code/i)).toBeInTheDocument()
  })

  it('says the account already exists when Supabase returns no identities', async () => {
    mock.supabase.auth.signUp.mockResolvedValueOnce({
      data: { user: { id: 'u1', identities: [] } },
      error: null,
    })
    await fillAndSubmit()
    expect(await screen.findByText(/already exists/i)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Verify your email' })).not.toBeInTheDocument()
  })
})

describe('Sign up top bar', () => {
  // You're already on Sign up, so the top-right button offers the OTHER page: Sign in.
  it('top-right button says "Sign in" and goes to /signin', () => {
    render(
      <MemoryRouter>
        <SignUp />
      </MemoryRouter>,
    )

    const topRight = within(document.querySelector('.topbar')).getByRole('link')
    expect(topRight).toHaveTextContent('Sign in')
    expect(topRight).toHaveAttribute('href', '/signin')
  })
})
