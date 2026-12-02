// SET-05: tests for the ConfirmDialog pop-up (follows the DS-04 Modal rules in testing.md:
// it opens, Esc closes it, focus moves inside and goes back to the button that opened it).
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ConfirmDialog from './ConfirmDialog'

// A tiny page with one button that opens the dialog, like Settings does.
function Harness({ onConfirm = vi.fn(), busy = false, error = '', confirmDisabled = false, danger = false }) {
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
        danger={danger}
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

  it('a danger dialog uses the shared outline button with no one-off inline colours', async () => {
    render(<Harness danger />)
    await userEvent.click(screen.getByRole('button', { name: 'Open it' }))

    const confirm = screen.getByRole('button', { name: 'Yes, delete' })
    expect(confirm).toHaveClass('btn', 'btn--outline')
    // code-review.md: colours come from the design system, not raw hex in a component.
    expect(confirm).not.toHaveAttribute('style')
  })

  it('shows an error message inside the dialog', async () => {
    render(<Harness error="Something went wrong" />)
    await userEvent.click(screen.getByRole('button', { name: 'Open it' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong')
  })
})

// ---------- Keyboard focus stays inside the dialog (the "focus trap") ----------

describe('ConfirmDialog focus trap', () => {
  async function openHarness(props) {
    const view = render(<Harness {...props} />)
    await userEvent.click(screen.getByRole('button', { name: 'Open it' }))
    return { ...view, dialog: screen.getByRole('dialog') }
  }

  it('Tab from the last button wraps around to the first', async () => {
    await openHarness()
    const cancel = screen.getByRole('button', { name: 'Cancel' })
    const confirm = screen.getByRole('button', { name: 'Yes, delete' })

    await userEvent.tab() // Cancel -> Yes, delete
    expect(confirm).toHaveFocus()
    await userEvent.tab() // Yes, delete -> wraps to Cancel
    expect(cancel).toHaveFocus()
  })

  it('Shift+Tab from the first button wraps around to the last', async () => {
    await openHarness()
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()

    await userEvent.tab({ shift: true })

    expect(screen.getByRole('button', { name: 'Yes, delete' })).toHaveFocus()
  })

  it('Tab and Shift+Tab while busy (buttons disabled) keep focus inside the dialog', async () => {
    const { dialog } = await openHarness({ busy: true })

    await userEvent.tab()
    expect(dialog).toContainElement(document.activeElement)
    await userEvent.tab({ shift: true })
    expect(dialog).toContainElement(document.activeElement)
    // The button behind the dialog never gets focus.
    expect(screen.getByRole('button', { name: 'Open it' })).not.toHaveFocus()
  })

  it('Shift+Tab from the dialog panel itself (e.g. after an error) goes to the last button', async () => {
    const { dialog } = await openHarness({ error: 'Something went wrong' })
    dialog.focus()

    await userEvent.tab({ shift: true })

    expect(screen.getByRole('button', { name: 'Yes, delete' })).toHaveFocus()
  })

  it('Escape and Tab still work after clicking the dark backdrop', async () => {
    const { dialog } = await openHarness()
    // Clicking the backdrop (outside the panel) moves focus to <body>.
    await userEvent.click(dialog.parentElement)

    await userEvent.tab()
    expect(dialog).toContainElement(document.activeElement)

    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('renders on top of the page (in <body>) and makes #root inert while open', async () => {
    // Like the real app: the page lives inside <div id="root">.
    const root = document.createElement('div')
    root.id = 'root'
    document.body.appendChild(root)
    try {
      render(<Harness />, { container: root })
      const opener = screen.getByRole('button', { name: 'Open it' })
      await userEvent.click(opener)

      const dialog = screen.getByRole('dialog')
      expect(root).not.toContainElement(dialog)
      expect(root).toHaveAttribute('inert')

      await userEvent.keyboard('{Escape}')
      expect(root).not.toHaveAttribute('inert')
      expect(opener).toHaveFocus()
    } finally {
      root.remove()
    }
  })
})
