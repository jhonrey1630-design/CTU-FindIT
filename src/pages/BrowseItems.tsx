import { useState } from 'react'
import {
  claimItem,
  getCurrentUser,
  getItems,
  type CampusItem,
} from '../data/lostFoundData'
import './BrowseItems.css'

type BrowseItemsProps = {
  onBack: () => void
}

type DisplayItem = {
  id?: string
  name: string
  category: string
  type: 'Found Item' | 'Lost Item'
  location: string
  date: string
  description: string
  isClaimed?: boolean
  claimedBy?: string
}

const DEFAULT_ITEMS: DisplayItem[] = [
  {
    name: 'Black Wallet',
    category: 'Personal Belongings',
    type: 'Found Item',
    location: 'School Library',
    date: 'December 8, 2026',
    description: 'A black wallet found near the library entrance.',
  },
  {
    name: 'Blue Water Bottle',
    category: 'Personal Belongings',
    type: 'Lost Item',
    location: 'COT Building',
    date: 'December 7, 2026',
    description: 'A blue water bottle with a sticker on it.',
  },
  {
    name: 'Scientific Calculator',
    category: 'School Supplies',
    type: 'Found Item',
    location: 'Computer Laboratory',
    date: 'December 6, 2026',
    description: 'A scientific calculator left on a computer desk.',
  },
]

function mapSavedItem(item: CampusItem): DisplayItem {
  return {
    id: item.id,
    name: item.title,
    category: item.category,
    type: item.kind === 'lost' ? 'Lost Item' : 'Found Item',
    location: item.location,
    date: item.dateReported,
    description: item.details || 'No extra details provided.',
    isClaimed: item.state === 'claimed',
    claimedBy: item.claimedBy,
  }
}

function BrowseItems({ onBack }: BrowseItemsProps) {
  const [searchText, setSearchText] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All Categories')
  const [selectedItem, setSelectedItem] = useState<DisplayItem | null>(null)
  const [refreshTick, setRefreshTick] = useState(0)

  const currentUser = getCurrentUser()
  const savedItems = getItems().map(mapSavedItem)
  const items: DisplayItem[] = [...savedItems, ...DEFAULT_ITEMS]

  void refreshTick

  const cleanSearch = searchText.trim().toLowerCase()
  const filteredItems = items.filter((item) => {
    const matchesCategory =
      selectedCategory === 'All Categories' || item.category === selectedCategory

    const matchesSearch =
      !cleanSearch ||
      item.name.toLowerCase().includes(cleanSearch) ||
      item.location.toLowerCase().includes(cleanSearch) ||
      item.description.toLowerCase().includes(cleanSearch) ||
      item.category.toLowerCase().includes(cleanSearch)

    return matchesCategory && matchesSearch
  })

  function handleClaim(item: DisplayItem) {
    if (!item.id) return
    const claimer = currentUser?.email || 'student@ctu.edu.ph'
    claimItem(item.id, claimer)
    setRefreshTick((t) => t + 1)
    setSelectedItem({
      ...item,
      isClaimed: true,
      claimedBy: claimer,
    })
  }

  return (
    <div className="browse-page">
      <header className="browse-header">
        <h2>CTU FindIT</h2>
        <button type="button" onClick={onBack}>Back to Dashboard</button>
      </header>

      <main className="browse-content">
        <h1>Browse Items</h1>
        <p className="browse-subtitle">
          View lost and found items reported around the campus.
        </p>

        <div className="browse-search">
          <input
            type="text"
            placeholder="Search for an item..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
          >
            <option>All Categories</option>
            <option>Electronics</option>
            <option>Personal Belongings</option>
            <option>School Supplies</option>
            <option>Clothing</option>
            <option>Others</option>
          </select>
        </div>

        <div className="items-grid">
          {filteredItems.map((item, index) => (
            <div className="browse-item-card" key={item.id || index}>
              <span className={item.type === 'Lost Item' ? 'item-type lost' : 'item-type found'}>
                {item.type}
              </span>

              <h3>{item.name}</h3>
              <p className="item-category">{item.category}</p>
              <p>{item.description}</p>

              <div className="item-details">
                <p><strong>Location:</strong> {item.location}</p>
                <p><strong>Date:</strong> {item.date}</p>
                {item.isClaimed && (
                  <p><strong>Status:</strong> Claimed{item.claimedBy ? ` by ${item.claimedBy}` : ''}</p>
                )}
              </div>

              <button
                type="button"
                className="view-item-button"
                onClick={() => setSelectedItem(item)}
              >
                View Details
              </button>
            </div>
          ))}
        </div>

        {selectedItem && (
          <div className="browse-item-card" style={{ marginTop: '24px' }}>
            <h3>{selectedItem.name}</h3>
            <p className="item-category">{selectedItem.category} • {selectedItem.type}</p>
            <p>{selectedItem.description}</p>
            <div className="item-details">
              <p><strong>Location:</strong> {selectedItem.location}</p>
              <p><strong>Date:</strong> {selectedItem.date}</p>
              <p>
                <strong>Status:</strong>{' '}
                {selectedItem.isClaimed
                  ? `Claimed${selectedItem.claimedBy ? ` by ${selectedItem.claimedBy}` : ''}`
                  : 'Open'}
              </p>
            </div>

            {selectedItem.id && !selectedItem.isClaimed && (
              <button
                type="button"
                className="view-item-button"
                onClick={() => handleClaim(selectedItem)}
              >
                Mark as Claimed
              </button>
            )}

            <button
              type="button"
              className="view-item-button"
              style={{ marginLeft: '10px' }}
              onClick={() => setSelectedItem(null)}
            >
              Close Details
            </button>
          </div>
        )}
      </main>
    </div>
  )
}

export default BrowseItems