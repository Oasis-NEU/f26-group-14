import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import useAsyncAction from '../../lib/useAsyncAction'
import { CATEGORIES, CONDITIONS, PAYMENT_METHODS, CAMPUS_NAMES, getMeetupSpots } from '../../lib/listingOptions'
import { shrinkImage } from '../../lib/shrinkImage'
// removeListingPhoto (from main, DATA-17) deletes the old photo and reports if it didn't really go.
import { LISTING_PHOTOS_BUCKET, removeListingPhoto } from '../../lib/listingPhotos'
import { formatPrice } from '../../lib/formatPrice'
import Button from '../ui/Button'
import ItemCard from '../ui/ItemCard'
import Select from '../ui/Select'
import { useSession } from '../../lib/auth'

const MAX_PHOTO_SIZE = 5 * 1024 * 1024 // 5 MB, same limit as the storage bucket
const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

// The form for posting a listing (Sell page) and for editing one (Edit page).
//   existingListing - (optional) the listing being edited. Leave it out to post a new one.
// Saves the photo to Supabase Storage, then saves the listing to the "listings" table,
// then opens the listing's page.
export default function ListingForm({ existingListing }) {
  // The signed-in user, from <AuthProvider> (AUTH-04). Only members reach this.
  const { session } = useSession()
  const isEditing = Boolean(existingListing)
  // When editing, every field starts with the listing's current value.
  const [title, setTitle] = useState(existingListing?.title ?? '')
  const [description, setDescription] = useState(existingListing?.description ?? '')
  const [price, setPrice] = useState(existingListing ? String(existingListing.price) : '')
  const [category, setCategory] = useState(existingListing?.category ?? '')
  const [condition, setCondition] = useState(existingListing?.condition ?? '')
  const [campus, setCampus] = useState(existingListing?.campus ?? '')
  const [meetupLocation, setMeetupLocation] = useState(existingListing?.meetup_location ?? '')
  const [paymentMethods, setPaymentMethods] = useState(existingListing?.payment_methods ?? [])
  const [existingPhotoUrl, setExistingPhotoUrl] = useState(existingListing?.photo_url ?? '') // already uploaded
  const [newPhoto, setNewPhoto] = useState(null) // picked but not uploaded yet
  const [previewUrl, setPreviewUrl] = useState('')
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const userId = session.user.id
  const photoInputRef = useRef(null)
  const [draggingPhoto, setDraggingPhoto] = useState(false) // a file is being dragged over the upload box

  // For new listings, start the Campus dropdown on the campus saved in the user's profile.
  useEffect(() => {
    if (isEditing) return
    let ignore = false

    async function loadProfileCampus() {
      const { data } = await supabase.from('profiles').select('campus').eq('id', userId).single()
      // Only fill it in if the user hasn't already picked a campus themselves.
      if (!ignore && data?.campus) setCampus((current) => current || data.campus)
    }

    loadProfileCampus()
    return () => {
      ignore = true
    }
  }, [userId, isEditing])

  // Meetup spots depend on the campus, so changing campus clears the old spot.
  function handleCampusChange(newCampus) {
    setCampus(newCampus)
    setMeetupLocation('')
  }

  // Checking a box adds that method to the list; unchecking removes it.
  function togglePaymentMethod(method) {
    if (paymentMethods.includes(method)) {
      setPaymentMethods(paymentMethods.filter((m) => m !== method))
    } else {
      setPaymentMethods([...paymentMethods, method])
    }
  }

  // Takes a photo from any source (the picker, the camera, or a drop): shrinks it, keeps it,
  // and makes a temporary preview link for it.
  async function acceptPhoto(file) {
    const smallFile = await shrinkImage(file)

    if (previewUrl) URL.revokeObjectURL(previewUrl) // free the old preview
    setNewPhoto(smallFile)
    setPreviewUrl(URL.createObjectURL(smallFile))
    setError('')
  }

  // Runs when a photo is taken or picked with the button.
  async function handlePhotoChange(event) {
    const input = event.target
    const file = input.files[0]
    if (!file) return // they closed the camera/picker without choosing anything

    await acceptPhoto(file)
    input.value = '' // so picking the same photo again still triggers onChange
  }

  // Drag and drop onto the upload box. Only reacts to dragged files (not dragged text
  // or links), and uses the first image if several are dropped.
  function isFileDrag(event) {
    return Array.from(event.dataTransfer?.types ?? []).includes('Files')
  }

  function handlePhotoDragOver(event) {
    if (!isFileDrag(event)) return
    event.preventDefault() // this is what tells the browser the box accepts a drop
    event.dataTransfer.dropEffect = 'copy'
    setDraggingPhoto(true)
  }

  function handlePhotoDragLeave(event) {
    if (event.currentTarget.contains(event.relatedTarget)) return // moved onto something inside the box
    setDraggingPhoto(false)
  }

  async function handlePhotoDrop(event) {
    if (!isFileDrag(event)) return
    event.preventDefault()
    setDraggingPhoto(false)

    const file = Array.from(event.dataTransfer.files).find((f) => f.type.startsWith('image/'))
    if (!file) {
      setError('Please drop an image (JPEG, PNG, or WebP).')
      return
    }
    await acceptPhoto(file)
  }

  // A file dropped just outside the box would make the browser leave the page and open the
  // picture. Stop that while this form is open, and show "not allowed" outside the box.
  useEffect(() => {
    function guard(event) {
      if (!Array.from(event.dataTransfer?.types ?? []).includes('Files')) return
      event.preventDefault()
      if (event.type === 'dragover' && !event.target.closest?.('.sell-photo__drop')) {
        event.dataTransfer.dropEffect = 'none'
      }
    }
    window.addEventListener('dragover', guard)
    window.addEventListener('drop', guard)
    return () => {
      window.removeEventListener('dragover', guard)
      window.removeEventListener('drop', guard)
    }
  }, [])

  // Removes both a newly picked photo and (when editing) the photo already on the listing.
  function handleRemovePhoto() {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setNewPhoto(null)
    setPreviewUrl('')
    setExistingPhotoUrl('')
  }

  // Returns an error message if something is wrong with the form, or '' if it's all good.
  function validate() {
    if (title.trim() === '') return 'Please add a title.'
    if (price === '' || Number(price) < 0) return 'Please enter a price of 0 or more.'
    if (category === '') return 'Please pick a category.'
    if (condition === '') return 'Please pick a condition.'
    if (campus === '') return 'Please pick your campus.'
    if (meetupLocation === '') return 'Please pick a meetup location.'
    if (paymentMethods.length === 0) return 'Please pick at least one payment method.'
    if (newPhoto && !ALLOWED_PHOTO_TYPES.includes(newPhoto.type)) return 'Photo must be a JPEG, PNG, or WebP image.'
    if (newPhoto && newPhoto.size > MAX_PHOTO_SIZE) return 'Photo must be under 5 MB.'
    return ''
  }

  const [saveListing, saving] = useAsyncAction(async () => {
    const problem = validate()
    if (problem) {
      setError(problem)
      return
    }

    setError('')

    // Step 1: upload the new photo (if one was picked) into this user's folder in the bucket.
    let newPhotoPath = null
    let photoUrl = existingPhotoUrl || null
    if (newPhoto) {
      const extension = newPhoto.name.split('.').pop()
      newPhotoPath = `${userId}/${Date.now()}.${extension}`

      const { error: uploadError } = await supabase.storage
        .from(LISTING_PHOTOS_BUCKET)
        .upload(newPhotoPath, newPhoto)

      if (uploadError) {
        setError(uploadError.message)
        return
      }

      photoUrl = supabase.storage.from(LISTING_PHOTOS_BUCKET).getPublicUrl(newPhotoPath).data.publicUrl
    }

    // Step 2: save the listing. seller_id and seller_email are filled in by the database.
    const fields = {
      title: title.trim(),
      description: description.trim(),
      price: Number(price),
      category,
      condition,
      campus,
      meetup_location: meetupLocation,
      payment_methods: paymentMethods,
      photo_url: photoUrl,
    }

    // .select('id').single() asks the database to send back the saved listing's id.
    const { data, error: saveError } = isEditing
      ? await supabase.from('listings').update(fields).eq('id', existingListing.id).select('id').single()
      : await supabase.from('listings').insert(fields).select('id').single()

    if (saveError) {
      // The listing didn't save, so remove the photo we just uploaded instead of leaving it behind.
      if (newPhotoPath) {
        await supabase.storage.from(LISTING_PHOTOS_BUCKET).remove([newPhotoPath])
      }
      setError(saveError.message)
      return
    }

    // When editing, if the old photo was replaced or removed, delete the old file from storage.
    const oldPhotoUrl = existingListing?.photo_url
    if (oldPhotoUrl && oldPhotoUrl !== photoUrl) {
      const { error: photoError } = await removeListingPhoto(oldPhotoUrl)
      if (photoError) console.error('Listing saved, but the old photo was not deleted:', photoError.message)
    }

    navigate(`/listing/${data.id}`)
  })

  function handleSubmit(event) {
    event.preventDefault()
    saveListing()
  }

  const shownPhoto = previewUrl || existingPhotoUrl

  const submitLabel = isEditing ? 'Save changes' : 'Post listing'
  const savingLabel = isEditing ? 'Saving...' : 'Posting...'

  return (
    <form className="glass glass--panel form-stack sell-form" onSubmit={handleSubmit} noValidate>
      <section className="sell-section">
        <h2 className="sell-section__title">The item</h2>

        <label>
          Title
          <input
            type="text"
            maxLength={100}
            placeholder="Calculus textbook, mini fridge..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>

        <label>
          Description
          <textarea
            maxLength={2000}
            placeholder="Size, edition, any wear and tear"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>

        <label className="sell-price">
          Price
          <span className="sell-price__field">
            <span aria-hidden="true">$</span>
            <input
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              placeholder="0 for free"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </span>
        </label>

        <ChipChoice legend="Category" options={CATEGORIES} value={category} onChange={setCategory} />
        <ChipChoice legend="Condition" options={CONDITIONS} value={condition} onChange={setCondition} />
      </section>

      <section className="sell-section">
        <h2 className="sell-section__title">Meetup</h2>
        <div className="sell-row">
          <Select
            label="Campus"
            value={campus}
            onChange={handleCampusChange}
            options={CAMPUS_NAMES}
            placeholder="Choose your campus"
          />

          <Select
            label="Meetup spot"
            value={meetupLocation}
            onChange={setMeetupLocation}
            options={getMeetupSpots(campus)}
            placeholder={campus === '' ? 'Pick a campus first' : 'Choose a spot on campus'}
            disabled={campus === ''}
          />
        </div>

        <fieldset className="chip-filter">
          <legend>Payment you accept</legend>
          {PAYMENT_METHODS.map((method) => (
            <label key={method} className={paymentMethods.includes(method) ? 'chip chip-selected' : 'chip'}>
              <input
                type="checkbox"
                checked={paymentMethods.includes(method)}
                onChange={() => togglePaymentMethod(method)}
              />
              {method}
            </label>
          ))}
        </fieldset>
        <p className="form-help">Payment happens in person when you meet. HuskyExchange never handles money.</p>
      </section>

      <section className="sell-section">
        <h2 className="sell-section__title">Photo <span className="sell-section__hint">optional</span></h2>

        <div className="sell-photo">
          {/* One file input for everything. Without `capture`, a phone's OS asks whether to
              take a photo or choose one from the library; a laptop just opens the file picker. */}
          <label
            className={[
              'sell-photo__drop',
              shownPhoto && 'sell-photo__drop--filled',
              draggingPhoto && 'sell-photo__drop--dragging',
            ].filter(Boolean).join(' ')}
            onDragOver={handlePhotoDragOver}
            onDragLeave={handlePhotoDragLeave}
            onDrop={handlePhotoDrop}
          >
            {shownPhoto ? (
              <img src={shownPhoto} alt="Your listing photo" />
            ) : (
              <span className="sell-photo__empty">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <circle cx="9" cy="10" r="1.6" />
                  <path d="M21 16l-5-5-8 8" />
                </svg>
                Upload photo
                <small>Drag one here, or take a photo or choose one · up to 5 MB</small>
              </span>
            )}
            {/* aria-label: once a photo is showing, the box holds only the image, so the input needs its own name. */}
            <input ref={photoInputRef} type="file" accept="image/*" aria-label="Listing photo" onChange={handlePhotoChange} />
            {draggingPhoto && (
              <span className="sell-photo__overlay">{shownPhoto ? 'Drop to replace photo' : 'Drop to upload photo'}</span>
            )}
          </label>

          {shownPhoto && (
            <div className="sell-photo__actions">
              <Button variant="outline" size="sm" onClick={() => photoInputRef.current?.click()}>
                Change photo
              </Button>
              <Button variant="ghost" size="sm" onClick={handleRemovePhoto}>
                Remove photo
              </Button>
            </div>
          )}
        </div>
      </section>

      <section className="sell-section">
        <h2 className="sell-section__title">How it shows in the feed</h2>
        <p className="form-help">This is the card buyers will see. It updates as you type.</p>
        <div className="sell-preview">
          <ItemCard
            title={title.trim() || 'Your item'}
            price={price === '' ? '' : formatPrice(price)}
            description={campus ? [campus, meetupLocation].filter(Boolean).join(' · ') : 'Pick a campus and meetup spot'}
            photoUrl={shownPhoto}
          />
        </div>
      </section>

      {error && <p className="form-message" role="alert">{error}</p>}

      <div className="sell-submit">
        <Button type="submit" size="lg" pending={saving} pendingLabel={savingLabel}>
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}

// Single-select version of the feed's filter chips: radio buttons styled as pills,
// so keyboard arrows and screen readers still treat them as one choice.
function ChipChoice({ legend, options, value, onChange }) {
  const name = useId()
  return (
    <fieldset className="chip-filter">
      <legend>{legend}</legend>
      {options.map((option) => (
        <label key={option} className={value === option ? 'chip chip-selected' : 'chip'}>
          <input
            type="radio"
            name={name}
            value={option}
            checked={value === option}
            onChange={() => onChange(option)}
          />
          {option}
        </label>
      ))}
    </fieldset>
  )
}
