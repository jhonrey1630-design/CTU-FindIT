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
  type: 'Found Item' | 'Lost Item'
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

  // CLAIM FORM STATES
  const [claimDetails, setClaimDetails] = useState('')
  const [contactInfo, setContactInfo] = useState('')
  const [claimSubmitting, setClaimSubmitting] = useState(false)
  const [claimMessage, setClaimMessage] = useState('')
  const [claimSubmitted, setClaimSubmitted] = useState(false)

  // FETCH ITEMS AND LISTEN FOR REALTIME UPDATES
  useEffect(() => {
    let ignore = false

    async function fetchItems() {
      const { data, error } = await supabase
        .from('items')
        .select('*')
        .eq('is_claimed', false)
        .order('created_at', { ascending: false })

      if (ignore) return

      if (error) {
        setError(error.message)
        setLoading(false)
        return
      }

      const formattedItems: DisplayItem[] = (data || []).map((item) => ({
        id: item.id,
        name: item.item_name,
        category: item.category || 'Others',
        type: item.status === 'lost' ? 'Lost Item' : 'Found Item',
        location: item.location || 'Not specified',
        date:
          item.date_lost_found ||
          (item.created_at
            ? new Date(item.created_at).toLocaleDateString()
            : 'No date provided'),
        description: item.description || 'No extra details provided.',
        isClaimed: false,
        imageUrl: item.image_url || '',
      }))

      setItems(formattedItems)
      setSelectedItem(current =>
        current && formattedItems.some(item => item.id === current.id)
          ? current
          : null
      )
      setLoading(false)
    }

    void fetchItems()

    const channel = supabase
      .channel('browse-items-realtime')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'items',
        },
        () => {
          void fetchItems()
        }
      )
      .subscribe()

    return () => {
      ignore = true
      void supabase.removeChannel(channel)
    }
  }, [])

  // Close modal with Escape key
  useEffect(() => {
    if (!selectedItem) return

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setSelectedItem(null)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedItem])

  // OPEN ITEM DETAILS
  function openItemDetails(item: DisplayItem) {
    setSelectedItem(item)
    setClaimDetails('')
    setContactInfo('')
    setClaimMessage('')
    setClaimSubmitted(false)
  }

  // SUBMIT CLAIM REQUEST
  async function submitClaim() {
    if (!selectedItem || selectedItem.type !== 'Found Item') {
      return
    }

    if (!claimDetails.trim()) {
      setClaimMessage('Please explain why this item belongs to you.')
      return
    }

    setClaimSubmitting(true)
    setClaimMessage('')

    try {
      const {
        data: { user },
        error: userError
      } = await supabase.auth.getUser()

      if (userError) throw userError

      if (!user) {
        throw new Error('Please log in before submitting a claim.')
      }

      const { error } = await supabase
        .from('claims')
        .insert({
          item_id: selectedItem.id,
          claimant_id: user.id,
          claim_details: claimDetails.trim(),
          contact_info: contactInfo.trim() || null
        })

      if (error) {
        if (error.code === '23505') {
          throw new Error(
            'You already have a pending claim for this item.'
          )
        }

        throw error
      }

      setClaimMessage(
        'Your claim request has been submitted successfully!'
      )

      setClaimDetails('')
      setContactInfo('')
      setClaimSubmitted(true)

    } catch (err) {
      console.error('Submit claim error:', err)

      setClaimMessage(
        err instanceof Error
          ? err.message
          : 'Failed to submit claim.'
      )
    } finally {
      setClaimSubmitting(false)
    }
  }

  // SEARCH AND FILTER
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

      {/* HEADER */}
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

        {/* SEARCH AND CATEGORY FILTER */}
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

        {/* LOADING AND ERRORS */}
        {loading && <p>Loading items...</p>}

        {error && (
          <p className="error-message">
            Failed to load items: {error}
          </p>
        )}

        {!loading && !error && filteredItems.length === 0 && (
          <p>No items found.</p>
        )}

        {/* ITEMS GRID */}
        <div className="items-grid">
          {!loading &&
            !error &&
            filteredItems.map((item) => (
              <div className="browse-item-card" key={item.id}>

                <span
                  className={
                    item.type === 'Lost Item'
                      ? 'item-type lost'
                      : 'item-type found'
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
                    <div className="no-image">
                      No Image Available
                    </div>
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
                </div>

                <button
                  type="button"
                  className="view-item-button"
                  onClick={() => openItemDetails(item)}
                >
                  View Details
                </button>

              </div>
            ))}
        </div>

        {/* SELECTED ITEM DETAILS MODAL */}
        {selectedItem && (
          <div
            onClick={() => setSelectedItem(null)}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0, 0, 0, 0.65)',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              padding: '20px',
              zIndex: 1000,
              overflowY: 'auto',
            }}
          >
            <section
              className="browse-item-card"
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                maxWidth: '560px',
                maxHeight: '90vh',
                overflowY: 'auto',
                margin: 0,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px',
                  marginBottom: '12px',
                }}
              >
                <h3 style={{ margin: 0 }}>{selectedItem.name}</h3>

                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  aria-label="Close modal"
                  style={{
                    background: 'transparent',
                    border: '1px solid #cbd5e1',
                    borderRadius: '8px',
                    padding: '6px 12px',
                    cursor: 'pointer',
                    color: 'inherit',
                    fontWeight: 600,
                  }}
                >
                  ✕
                </button>
              </div>

              {selectedItem.imageUrl && (
                <img
                  src={selectedItem.imageUrl}
                  alt={selectedItem.name}
                  style={{
                    width: '100%',
                    maxHeight: '240px',
                    objectFit: 'cover',
                    borderRadius: '10px',
                    marginBottom: '12px',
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
                  <strong>Status:</strong> Open
                </p>
              </div>

              {/* CLAIM REQUEST FORM */}
              {selectedItem.type === 'Found Item' &&
                !selectedItem.isClaimed && (
                  <div
                    style={{
                      marginTop: '20px',
                      padding: '20px',
                      border: '1px solid #475569',
                      borderRadius: '10px'
                    }}
                  >
                    <h3>Claim This Item</h3>

                    <p>
                      Provide details to help the administrator
                      verify that this item belongs to you.
                    </p>

                    <label>
                      Why does this item belong to you?
                    </label>

                    <textarea
                      value={claimDetails}
                      onChange={e => setClaimDetails(e.target.value)}
                      placeholder="Describe the item and details that can prove ownership..."
                      rows={4}
                      disabled={claimSubmitting || claimSubmitted}
                      style={{
                        width: '100%',
                        padding: '10px',
                        marginTop: '8px',
                        marginBottom: '15px',
                        boxSizing: 'border-box',
                        resize: 'vertical'
                      }}
                    />

                    <label>
                      Contact Information (Optional)
                    </label>

                    <input
                      type="text"
                      value={contactInfo}
                      onChange={e => setContactInfo(e.target.value)}
                      placeholder="Your contact number or email"
                      disabled={claimSubmitting || claimSubmitted}
                      style={{
                        width: '100%',
                        padding: '10px',
                        marginTop: '8px',
                        marginBottom: '15px',
                        boxSizing: 'border-box'
                      }}
                    />

                    {claimMessage && (
                      <p
                        role="status"
                        style={{
                          color: claimSubmitted ? '#16a34a' : '#dc2626',
                          fontWeight: 600
                        }}
                      >
                        {claimMessage}
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={submitClaim}
                      disabled={
                        claimSubmitting ||
                        claimSubmitted ||
                        !claimDetails.trim()
                      }
                      className="view-item-button"
                    >
                      {claimSubmitting
                        ? 'Submitting...'
                        : claimSubmitted
                          ? 'Claim Submitted'
                          : 'Submit Claim Request'}
                    </button>
                  </div>
                )}

              <button
                type="button"
                className="view-item-button"
                onClick={() => setSelectedItem(null)}
                style={{ marginTop: '15px' }}
              >
                Close Details
              </button>

            </section>
          </div>
        )}

      </main>
    </div>
  )
}

export default BrowseItems