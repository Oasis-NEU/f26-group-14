// Austin's <Select> (src/components/ui/Select.jsx) is a button that opens a list, not a native
// <select>, so userEvent.selectOptions() can't drive it. This picks an option the way a person
// does: click the box (role "combobox"), then click the option in the list that opens.
//
//   await pickOption(user, /^Campus/, 'Boston')
//
// `label` matches the box's accessible name, which is its label followed by what it shows now
// (e.g. "Campus (optional) Not set"), so a regex that starts with the label works best.
import { screen } from '@testing-library/react'

export async function pickOption(user, label, optionName) {
  await user.click(screen.getByRole('combobox', { name: label }))
  await user.click(await screen.findByRole('option', { name: optionName }))
}
