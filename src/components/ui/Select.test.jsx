// Select (Austin, DS-03) replaces every native <select>: campus on Sign up, Sell, Settings, and the
// Feed filter, plus the meetup spot on Sell. If it can't be operated by mouse AND keyboard, those
// forms can't be filled in, so these check both, plus the "All campuses"-style empty option.
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Select from './Select'

const CAMPUSES = ['Boston', 'Burlington', 'Oakland', 'Seattle']

// Select is controlled (the page owns the value), so the test holds the value like a page would.
function Harness({ onChange = () => {}, initial = '', ...props }) {
  const [value, setValue] = useState(initial)
  return (
    <Select
      label="Campus"
      value={value}
      onChange={(next) => {
        onChange(next)
        setValue(next)
      }}
      options={CAMPUSES}
      {...props}
    />
  )
}

function box() {
  return screen.getByRole('combobox', { name: /^Campus/ })
}

describe('Select', () => {
  it('shows the placeholder, then picks an option by clicking it', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} placeholder="Choose your campus" />)

    expect(box()).toHaveTextContent('Choose your campus')
    expect(box()).toHaveAttribute('aria-expanded', 'false')

    await user.click(box())
    expect(box()).toHaveAttribute('aria-expanded', 'true')
    await user.click(screen.getByRole('option', { name: 'Oakland' }))

    expect(onChange).toHaveBeenCalledWith('Oakland') // a plain string, not an event
    expect(box()).toHaveTextContent('Oakland')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('can be operated with the keyboard alone', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)

    box().focus()
    await user.keyboard('{ArrowDown}') // opens on the first option
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    await user.keyboard('{ArrowDown}{Enter}') // moves to the second and picks it

    expect(onChange).toHaveBeenLastCalledWith('Burlington')
    expect(box()).toHaveFocus()
  })

  it('jumps to an option by typing its first letters', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)

    box().focus()
    await user.keyboard('se{Enter}')

    expect(onChange).toHaveBeenLastCalledWith('Seattle')
  })

  it('closes on Escape without changing the value', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} initial="Boston" />)

    await user.click(box())
    await user.keyboard('{ArrowDown}{Escape}')

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(onChange).not.toHaveBeenCalled()
    expect(box()).toHaveTextContent('Boston')
  })

  it('adds an empty first option that clears the value when emptyLabel is given', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} initial="Seattle" emptyLabel="All campuses" />)

    await user.click(box())
    const options = screen.getAllByRole('option')
    expect(options[0]).toHaveTextContent('All campuses')
    expect(screen.getByRole('option', { name: 'Seattle' })).toHaveAttribute('aria-selected', 'true')

    await user.click(options[0])
    expect(onChange).toHaveBeenCalledWith('')
    expect(box()).toHaveTextContent('All campuses')
  })

  it('does not report a change when the option that is already chosen is picked again', async () => {
    // Like a native <select>. The Sell form clears the meetup spot on every campus change,
    // so re-picking the same campus must not count as one.
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} initial="Boston" />)

    await user.click(box())
    await user.click(screen.getByRole('option', { name: 'Boston' }))

    expect(onChange).not.toHaveBeenCalled()
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('does not open while disabled', async () => {
    const user = userEvent.setup()
    render(<Harness disabled />)

    await user.click(box())

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })
})
