
import './FoundItem.css'

type FoundItemProps = {
  onBack: () => void
}

function FoundItem({ onBack }: FoundItemProps) {
  return (
    <div className="found-page">
      <div className="found-container">
        <button className="found-back" onClick={onBack}>
          ← Back to Dashboard
        </button>

        <h1>Report Found Item</h1>
        <p>Help another student recover their missing belongings.</p>

        <form onSubmit={(e) => e.preventDefault()}>
          <label>Item Name</label>
          <input
            type="text"
            placeholder="Example: Black Wallet"
            required
          />

          <label>Category</label>
          <select required defaultValue="">
            <option value="" disabled>Select category</option>
            <option>Electronics</option>
            <option>Personal Belongings</option>
            <option>School Supplies</option>
            <option>Clothing</option>
            <option>Others</option>
          </select>

          <label>Description</label>
          <textarea
            placeholder="Describe the item you found..."
            rows={4}
            required
          />

          <label>Date Found</label>
          <input type="date" required />

          <label>Location Found</label>
          <input
            type="text"
            placeholder="Example: CTU Library"
            required
          />

          <label>Contact Information</label>
          <input
            type="text"
            placeholder="Enter your contact number or email"
            required
          />

          <label>Upload Item Photo (Optional)</label>
          <input type="file" accept="image/*" />

          <button type="submit" className="found-submit">
            Submit Found Item Report
          </button>
        </form>
      </div>
    </div>
  )
}

export default FoundItem
