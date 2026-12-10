import { useState } from 'react'
import { addItem, getCurrentUser } from '../data/lostFoundData'
import './FoundItem.css'

type FoundItemProps = {
  onBack: () => void
}

function FoundItem({ onBack }: FoundItemProps) {
  const currentUser = getCurrentUser()

  const [itemName, setItemName] = useState('')
  const [category, setCategory] = useState('')
  const [description, setDescription] = useState('')
  const [dateFound, setDateFound] = useState('')
  const [locationFound, setLocationFound] = useState('')
  const [contactInfo, setContactInfo] = useState(currentUser?.email || '')
  const [photoName, setPhotoName] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    const combinedDetails = [
      description.trim(),
      contactInfo.trim() ? `Contact: ${contactInfo.trim()}` : '',
      photoName ? `Photo: ${photoName}` : '',
    ]
      .filter(Boolean)
      .join(' | ')

    const result = addItem({
      title: itemName,
      category: category || 'Others',
      location: locationFound,
      dateReported: dateFound,
      details: combinedDetails,
      kind: 'found',
      reportedBy: contactInfo.trim() || currentUser?.email || 'student@ctu.edu.ph',
    })

    if (!result.ok) {
      setSuccess('')
      setError(result.message)
      return
    }

    setError('')
    setSuccess(result.message)
    setItemName('')
    setCategory('')
    setDescription('')
    setDateFound('')
    setLocationFound('')
    setPhotoName('')
  }

  return (
    <div className="found-page">
      <div className="found-container">
        <button type="button" className="found-back" onClick={onBack}>
          ← Back to Dashboard
        </button>

        <h1>Report Found Item</h1>
        <p>Help another student recover their missing belongings.</p>

        <form onSubmit={handleSubmit}>
          <label>Item Name</label>
          <input
            type="text"
            placeholder="Example: Black Wallet"
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            required
          />

          <label>Category</label>
          <select
            required
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="" disabled>Select category</option>
            <option value="Electronics">Electronics</option>
            <option value="Personal Belongings">Personal Belongings</option>
            <option value="School Supplies">School Supplies</option>
            <option value="Clothing">Clothing</option>
            <option value="Others">Others</option>
          </select>

          <label>Description</label>
          <textarea
            placeholder="Describe the item you found..."
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />

          <label>Date Found</label>
          <input
            type="date"
            value={dateFound}
            onChange={(e) => setDateFound(e.target.value)}
            required
          />

          <label>Location Found</label>
          <input
            type="text"
            placeholder="Example: CTU Library"
            value={locationFound}
            onChange={(e) => setLocationFound(e.target.value)}
            required
          />

          <label>Contact Information</label>
          <input
            type="text"
            placeholder="Enter your contact number or email"
            value={contactInfo}
            onChange={(e) => setContactInfo(e.target.value)}
            required
          />

          <label>Upload Item Photo (Optional)</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0]
              setPhotoName(file ? file.name : '')
            }}
          />

          {error && <p className="error-message">{error}</p>}
          {success && <p className="success-message">{success}</p>}

          <button type="submit" className="found-submit">
            Submit Found Item Report
          </button>
        </form>
      </div>
    </div>
  )
}

export default FoundItem