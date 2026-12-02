// SET-05: tests for the ConfirmDialog pop-up (follows the DS-04 Modal rules in testing.md:
// it opens, Esc closes it, focus moves inside and goes back to the button that opened it).
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ConfirmDialog from './ConfirmDialog'

// A tiny page with one button that opens the dialog, like Settings does.
function Harness({ onConfirm = vi.fn(), busy = false, error = '', confirmDisabled = false }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Open it</button>
      <ConfirmDialog
        open={open}
        title="Delete your account?"
        confirmLabel="Yes, delete"
        onConfirm={onConfirm}
        onCancel={() => setOpen(false)}
        busy={busy}
        error={error}
        confirmDisabled={confirmDisabled}
      >
        <p>This can't be undone.</p>
      </ConfirmDialog>
    </>
  )
}

describe('ConfirmDialog', () => {
  it('renders nothing while closed', () => {
    render(<Harness />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('opens as a labelled modal dialog and moves focus inside it', async () => {
    render(<Harness />)
    await userEvent.click(screen.getByRole('button', { name: 'Open it' }))

    const dialog = screen.getByRole('dialog', { name: 'Delete your account?' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    // Focus starts on Cancel, the safe choice, so pressing Enter by accident deletes nothing.
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
  })

  it('closes on Escape and gives focus back to the button that opened it', async () => {
    render(<Harness />)
    const opener = screen.getByRole('button', { name: 'Open it' })
    await userEvent.click(opener)

    await userEvent.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(opener).toHaveFocus()
  })

  it('calls onConfirm when the confirm button is clicked', async () => {
    const onConfirm = vi.fn()
    render(<Harness onConfirm={onConfirm} />)
    await userEvent.click(screen.getByRole('button', { name: 'Open it' }))

    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))

    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('disables both buttons while busy', async () => {
    const onConfirm = vi.fn()
    render(<Harness onConfirm={onConfirm} busy />)
    await userEvent.click(screen.getByRole('button', { name: 'Open it' }))

    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
    const confirm = screen.getByRole('button', { name: 'Working...' })
    expect(confirm).toBeDisabled()
    await userEvent.click(confirm)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('confirmDisabled disables only the confirm button', async () => {
    const onConfirm = vi.fn()
    render(<Harness onConfirm={onConfirm} confirmDisabled />)
    await userEvent.click(screen.getByRole('button', { name: 'Open it' }))

    expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled()
    const confirm = screen.getByRole('button', { name: 'Yes, delete' })
    expect(confirm).toBeDisabled()
    await userEvent.click(confirm)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('shows an error message inside the dialog', async () => {
    render(<Harness error="Something went wrong" />)
    await userEvent.click(screen.getByRole('button', { name: 'Open it' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong')
  })
})
