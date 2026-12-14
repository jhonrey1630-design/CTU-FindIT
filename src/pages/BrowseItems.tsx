import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import './BrowseItems.css'

type BrowseItemsProps = {
  onBack: () => void
}

type DisplayItem = {
  id: string
  name: string
  category: string
  type: 'Found Item' | 'Lost Item' | 'Returned / Claimed'
  location: string
  date: string
  description: string
  isClaimed: boolean
  imageUrl?: string
}

function BrowseItems({ onBack }: BrowseItemsProps) {
  const [searchText, setSearchText] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All Categories')
  const [selectedItem, setSelectedItem] = useState<DisplayItem | null>(null)

  const [items, setItems] = useState<DisplayItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let ignore = false

    async function fetchItems() {
      const { data, error } = await supabase
        .from('items')
        .select('*')
        .order('created_at', { ascending: false })

      if (ignore) return

      if (error) {
        setError(error.message)
        setLoading(false)
        return
      }

      const formattedItems: DisplayItem[] = (data || []).map((item) => {
        const isResolved = item.status === 'claimed' || item.status === 'returned'

        return {
          id: item.id,
          name: item.item_name,
          category: item.category || 'Others',
          type:
            item.status === 'lost'
              ? 'Lost Item'
              : item.status === 'found'
                ? 'Found Item'
                : 'Returned / Claimed',
          location: item.location || 'Not specified',
          date:
            item.date_lost_found ||
            (item.created_at
              ? new Date(item.created_at).toLocaleDateString()
              : 'No date provided'),
          description: item.description || 'No extra details provided.',
          isClaimed: isResolved,
          imageUrl: item.image_url || '',
        }
      })

      setItems(formattedItems)
      setLoading(false)
    }

    fetchItems()

    return () => {
      ignore = true
    }
  }, [])

  const cleanSearch = searchText.trim().toLowerCase()

  const filteredItems = items.filter((item) => {
    const matchesCategory =
      selectedCategory === 'All Categories' ||
      item.category === selectedCategory

    const matchesSearch =
      !cleanSearch ||
      item.name.toLowerCase().includes(cleanSearch) ||
      (item.location ?? '').toLowerCase().includes(cleanSearch) ||
      (item.description ?? '').toLowerCase().includes(cleanSearch) ||
      (item.category ?? '').toLowerCase().includes(cleanSearch)

    return matchesCategory && matchesSearch
  })

  return (
    <div className="browse-page">
      <header className="browse-header">
        <h2>CTU FindIT</h2>
        <button type="button" onClick={onBack}>
          Back to Dashboard
        </button>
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

        {loading && <p>Loading items...</p>}

        {error && (
          <p className="error-message">
            Failed to load items: {error}
          </p>
        )}

        {!loading && !error && filteredItems.length === 0 && (
          <p>No items found.</p>
        )}

        <div className="items-grid">
          {!loading &&
            !error &&
            filteredItems.map((item) => (
              <div className="browse-item-card" key={item.id}>
                <span
                  className={
                    item.type === 'Lost Item'
                      ? 'item-type lost'
                      : item.type === 'Found Item'
                        ? 'item-type found'
                        : 'item-type claimed'
                  }
                >
                  {item.type}
                </span>

                <div className="item-image-container">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="item-image"
                    />
                  ) : (
                    <div className="no-image">No Image Available</div>
                  )}
                </div>

                <h3>{item.name}</h3>
                <p className="item-category">{item.category}</p>
                <p>{item.description}</p>

                <div className="item-details">
                  <p>
                    <strong>Location:</strong> {item.location}
                  </p>
                  <p>
                    <strong>Date:</strong> {item.date}
                  </p>

                  {item.isClaimed && (
                    <p>
                      <strong>Status:</strong> Returned / Claimed
                    </p>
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

            {selectedItem.imageUrl && (
              <img
                src={selectedItem.imageUrl}
                alt={selectedItem.name}
                style={{
                  width: '100%',
                  maxWidth: '400px',
                  height: '220px',
                  objectFit: 'cover',
                  borderRadius: '10px',
                }}
              />
            )}

            <p className="item-category">
              {selectedItem.category} • {selectedItem.type}
            </p>

            <p>{selectedItem.description}</p>

            <div className="item-details">
              <p>
                <strong>Location:</strong> {selectedItem.location}
              </p>
              <p>
                <strong>Date:</strong> {selectedItem.date}
              </p>
              <p>
                <strong>Status:</strong>{' '}
                {selectedItem.isClaimed ? 'Returned / Claimed' : 'Open'}
              </p>
            </div>

            <button
              type="button"
              className="view-item-button"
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