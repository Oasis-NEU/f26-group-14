// DS-03 merge check (SELL-01/02 row in docs/workflow/testing.md): "When editing, a replaced
// photo's old file is removed." Austin restyled ListingForm while main fixed this in DATA-17
// (removeListingPhoto checks the file really went). This test proves the restyle kept the fix.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithSession } from '../../test/renderWithSession'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { CATEGORIES, CONDITIONS, CAMPUS_NAMES, PAYMENT_METHODS, getMeetupSpots } from '../../lib/listingOptions'
import ListingForm from './ListingForm'

const mock = vi.hoisted(() => ({ supabase: null }))
vi.mock('../../lib/supabase', async () => {
  const { createSupabaseMock } = await import('../../test/supabaseMock')
  mock.supabase = createSupabaseMock()
  return { supabase: mock.supabase }
})

// Keep the real bucket name, but replace removeListingPhoto so we can see if it was called.
vi.mock('../../lib/listingPhotos', async (importOriginal) => ({
  ...(await importOriginal()),
  removeListingPhoto: vi.fn(),
}))
import { removeListingPhoto } from '../../lib/listingPhotos'

// shrinkImage draws on a <canvas>, which the fake browser (jsdom) doesn't have.
vi.mock('../../lib/shrinkImage', () => ({ shrinkImage: vi.fn(async (file) => file) }))

const session = { user: { id: 'user-123' } }
const OLD_PHOTO = 'https://example.test/storage/v1/object/public/listing-photos/user-123/old.jpg'
const campus = CAMPUS_NAMES[0]

// A listing that already passes validation, so "Save changes" goes straight to saving.
const existingListing = {
  id: 7,
  title: 'IKEA desk lamp',
  description: 'Works great',
  price: 12,
  category: CATEGORIES[0],
  condition: CONDITIONS[0],
  campus,
  meetup_location: getMeetupSpots(campus)[0],
  payment_methods: [PAYMENT_METHODS[0]],
  photo_url: OLD_PHOTO,
}

function renderEditForm() {
  renderWithSession(
    <MemoryRouter initialEntries={['/listing/7/edit']}>
      <Routes>
        <Route path="/listing/7/edit" element={<ListingForm existingListing={existingListing} />} />
        <Route path="/listing/:id" element={<h1>Listing page</h1>} />
      </Routes>
    </MemoryRouter>,
    { session: session },
  )
}

async function replacePhotoAndSave() {
  const newPhoto = new File(['new'], 'new.jpg', { type: 'image/jpeg' })
  await userEvent.upload(screen.getByLabelText('Listing photo'), newPhoto)
  await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
}

beforeEach(() => {
  vi.clearAllMocks()
  // The listing update answers with the saved listing's id.
  mock.supabase.setResult({ data: { id: 7 }, error: null })
  URL.createObjectURL = vi.fn(() => 'blob:preview')
  URL.revokeObjectURL = vi.fn()
})

describe('ListingForm: replacing a photo while editing', () => {
  it('deletes the old photo file with removeListingPhoto', async () => {
    removeListingPhoto.mockResolvedValue({ error: null })
    renderEditForm()

    await replacePhotoAndSave()

    expect(await screen.findByRole('heading', { name: 'Listing page' })).toBeInTheDocument()
    expect(removeListingPhoto).toHaveBeenCalledWith(OLD_PHOTO)
  })

  it('logs an error, but still opens the listing, if the old file was not deleted', async () => {
    removeListingPhoto.mockResolvedValue({ error: { message: 'The photo file was not deleted.' } })
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    renderEditForm()

    await replacePhotoAndSave()

    expect(await screen.findByRole('heading', { name: 'Listing page' })).toBeInTheDocument()
    expect(consoleError).toHaveBeenCalledWith(
      'Listing saved, but the old photo was not deleted:',
      'The photo file was not deleted.',
    )
    consoleError.mockRestore()
  })
})
