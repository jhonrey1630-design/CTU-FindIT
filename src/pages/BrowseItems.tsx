
import './BrowseItems.css'

type BrowseItemsProps = {
  onBack: () => void
}

function BrowseItems({ onBack }: BrowseItemsProps) {
  const items = [
    {
      name: 'Black Wallet',
      category: 'Personal Belongings',
      type: 'Found Item',
      location: 'School Library',
      date: 'December 8, 2026',
      description: 'A black wallet found near the library entrance.'
    },
    {
      name: 'Blue Water Bottle',
      category: 'Personal Belongings',
      type: 'Lost Item',
      location: 'COT Building',
      date: 'December 7, 2026',
      description: 'A blue water bottle with a sticker on it.'
    },
    {
      name: 'Scientific Calculator',
      category: 'School Supplies',
      type: 'Found Item',
      location: 'Computer Laboratory',
      date: 'December 6, 2026',
      description: 'A scientific calculator left on a computer desk.'
    }
  ]

  return (
    <div className="browse-page">
      <header className="browse-header">
        <h2>CTU FindIT</h2>
        <button onClick={onBack}>Back to Dashboard</button>
      </header>

      <main className="browse-content">
        <h1>Browse Items</h1>
        <p className="browse-subtitle">
          View lost and found items reported around the campus.
        </p>

        <div className="browse-search">
          <input type="text" placeholder="Search for an item..." />
          <select defaultValue="All Categories">
            <option>All Categories</option>
            <option>Electronics</option>
            <option>Personal Belongings</option>
            <option>School Supplies</option>
            <option>Clothing</option>
            <option>Others</option>
          </select>
        </div>

        <div className="items-grid">
          {items.map((item, index) => (
            <div className="browse-item-card" key={index}>
              <span className={item.type === 'Lost Item' ? 'item-type lost' : 'item-type found'}>
                {item.type}
              </span>

              <h3>{item.name}</h3>
              <p className="item-category">{item.category}</p>
              <p>{item.description}</p>

              <div className="item-details">
                <p><strong>Location:</strong> {item.location}</p>
                <p><strong>Date:</strong> {item.date}</p>
              </div>

              <button className="view-item-button">View Details</button>
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}

export default BrowseItems
