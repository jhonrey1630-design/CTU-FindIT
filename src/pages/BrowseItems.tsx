import { useEffect, useRef, useState } from 'react'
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
  reporterName: string
  isClaimed: boolean
  imageUrl?: string
}

type LightboxImage = {
  url: string
  title: string
}

const MIN_ZOOM = 0.5
const MAX_ZOOM = 4.0

function getTouchDistance(touches: React.TouchList) {
  const [a, b] = [touches[0], touches[1]]
  return Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY)
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (!err) return fallback
  if (err instanceof Error && err.message) return err.message
  if (typeof err === 'object') {
    const record = err as { message?: unknown; details?: unknown; code?: unknown }
    const msg = typeof record.message === 'string' && record.message.trim() ? record.message.trim() : ''
    const details =
      typeof record.details === 'string' && record.details.trim() ? record.details.trim() : ''
    const code = typeof record.code === 'string' && record.code.trim() ? `[${record.code.trim()}] ` : ''
    if (msg && details && !msg.includes(details)) {
      return `${code}${msg} (${details})`
    }
    if (msg) {
      return `${code}${msg}`
    }
  }
  return fallback
}

function BrowseItems({ onBack }: BrowseItemsProps) {
  const [searchText, setSearchText] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All Categories')
  const [selectedItem, setSelectedItem] = useState<DisplayItem | null>(null)
  const [lightboxImage, setLightboxImage] = useState<LightboxImage | null>(null)
  const [zoomScale, setZoomScale] = useState(1)
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)

  const lightboxOverlayRef = useRef<HTMLDivElement | null>(null)
  const dragStartRef = useRef({ x: 0, y: 0 })
  const didDragRef = useRef(false)
  const pinchStartDistRef = useRef<number | null>(null)
  const pinchStartZoomRef = useRef<number>(1)

  const [items, setItems] = useState<DisplayItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // LOGGED-IN USER DEFAULT CONTACT
  const [defaultContact, setDefaultContact] = useState('')

  // CLAIM / FOUND REPORT FORM STATES
  const [showActionForm, setShowActionForm] = useState(false)
  const [claimDetails, setClaimDetails] = useState('')
  const [contactInfo, setContactInfo] = useState('')
  const [claimSubmitting, setClaimSubmitting] = useState(false)
  const [claimMessage, setClaimMessage] = useState('')
  const [claimSubmitted, setClaimSubmitted] = useState(false)

  // PRE-LOAD LOGGED-IN STUDENT'S EMAIL FOR CONVENIENT AUTO-FILL
  useEffect(() => {
    let ignore = false

    async function loadCurrentUserContact() {
      const {
        data: { user }
      } = await supabase.auth.getUser()

      if (!user || ignore) return

      const { data: profile } = await supabase
        .from('profiles')
        .select('email')
        .eq('id', user.id)
        .maybeSingle()

      if (ignore) return

      const resolvedContact = profile?.email || user.email || ''
      setDefaultContact(resolvedContact)
    }

    void loadCurrentUserContact()

    return () => {
      ignore = true
    }
  }, [])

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
        reporterName: item.reporter_name || 'CTU Student',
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

  // Keyboard shortcuts: Escape to close, +/- to zoom, 0 to reset
  useEffect(() => {
    if (!selectedItem && !lightboxImage) return

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (lightboxImage) {
          closeLightbox()
        } else if (selectedItem) {
          setSelectedItem(null)
        }
      } else if (lightboxImage) {
        if (e.key === '+' || e.key === '=') {
          applyZoom(zoomScale + 0.25)
        } else if (e.key === '-') {
          applyZoom(zoomScale - 0.25)
        } else if (e.key === '0') {
          resetZoom()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedItem, lightboxImage, zoomScale])

  // Non-passive mouse wheel listener for smooth manual zooming
  useEffect(() => {
    const overlay = lightboxOverlayRef.current
    if (!lightboxImage || !overlay) return

    function handleWheel(e: WheelEvent) {
      e.preventDefault()
      const delta = -e.deltaY * 0.0015
      setZoomScale((prev) => {
        const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, +(prev + delta).toFixed(2)))
        if (next <= 1) {
          setPanOffset({ x: 0, y: 0 })
        }
        return next
      })
    }

    overlay.addEventListener('wheel', handleWheel, { passive: false })
    return () => overlay.removeEventListener('wheel', handleWheel)
  }, [lightboxImage])

  function applyZoom(target: number) {
    const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, +target.toFixed(2)))
    setZoomScale(clamped)
    if (clamped <= 1) {
      setPanOffset({ x: 0, y: 0 })
    }
  }

  function resetZoom() {
    setZoomScale(1)
    setPanOffset({ x: 0, y: 0 })
  }

  function openLightbox(url: string, title: string) {
    resetZoom()
    setLightboxImage({ url, title })
  }

  function closeLightbox() {
    setLightboxImage(null)
    resetZoom()
    setIsDragging(false)
    pinchStartDistRef.current = null
  }

  // Click-and-drag panning handlers when zoomed in (desktop)
  function handleMouseDown(e: React.MouseEvent) {
    if (zoomScale <= 1) return
    e.preventDefault()
    setIsDragging(true)
    didDragRef.current = false
    dragStartRef.current = {
      x: e.clientX - panOffset.x,
      y: e.clientY - panOffset.y,
    }
  }

  function handleMouseMove(e: React.MouseEvent) {
    if (!isDragging) return
    didDragRef.current = true
    setPanOffset({
      x: e.clientX - dragStartRef.current.x,
      y: e.clientY - dragStartRef.current.y,
    })
  }

  function handleMouseUp() {
    setIsDragging(false)
  }

  // Touch pinch-to-zoom & drag panning handlers (mobile / tablet)
  function handleTouchStart(e: React.TouchEvent) {
    if (e.touches.length === 2) {
      setIsDragging(false)
      pinchStartDistRef.current = getTouchDistance(e.touches)
      pinchStartZoomRef.current = zoomScale
    } else if (e.touches.length === 1 && zoomScale > 1) {
      setIsDragging(true)
      didDragRef.current = false
      dragStartRef.current = {
        x: e.touches[0].clientX - panOffset.x,
        y: e.touches[0].clientY - panOffset.y,
      }
    }
  }

  function handleTouchMove(e: React.TouchEvent) {
    if (e.touches.length === 2 && pinchStartDistRef.current) {
      e.preventDefault()
      const currentDist = getTouchDistance(e.touches)
      const ratio = currentDist / pinchStartDistRef.current
      applyZoom(pinchStartZoomRef.current * ratio)
    } else if (e.touches.length === 1 && isDragging && zoomScale > 1) {
      e.preventDefault()
      didDragRef.current = true
      setPanOffset({
        x: e.touches[0].clientX - dragStartRef.current.x,
        y: e.touches[0].clientY - dragStartRef.current.y,
      })
    }
  }

  function handleTouchEnd() {
    pinchStartDistRef.current = null
    setIsDragging(false)
  }

  // OPEN ITEM DETAILS
  function openItemDetails(item: DisplayItem) {
    setSelectedItem(item)
    setShowActionForm(item.type === 'Lost Item')
    setClaimDetails('')
    setContactInfo(defaultContact)
    setClaimMessage('')
    setClaimSubmitted(false)
  }

  // SUBMIT CLAIM OR FOUND-ITEM REPORT
  async function submitClaim() {
    if (!selectedItem || selectedItem.isClaimed) {
      return
    }

    const isLostItem = selectedItem.type === 'Lost Item'

    if (!claimDetails.trim()) {
      setClaimMessage(
        isLostItem
          ? 'Please share where/when you found this item or details to help verify it.'
          : 'Please explain why this item belongs to you.'
      )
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
        throw new Error(
          isLostItem
            ? 'Please log in before reporting that you found this item.'
            : 'Please log in before submitting a claim.'
        )
      }

      const formattedDetails = isLostItem
        ? `[Found Report on Lost Item] ${claimDetails.trim()}`
        : claimDetails.trim()

      const { error } = await supabase
        .from('claims')
        .insert({
          item_id: selectedItem.id,
          claimant_id: user.id,
          claim_details: formattedDetails,
          contact_info: contactInfo.trim() || null
        })

      if (error) {
        if (error.code === '23505') {
          throw new Error(
            isLostItem
              ? 'You already submitted a found report for this item.'
              : 'You already have a pending claim for this item.'
          )
        }

        throw error
      }

      setClaimMessage(
        isLostItem
          ? 'Your found-item report has been submitted for admin review!'
          : 'Your claim request has been submitted successfully!'
      )

      setClaimDetails('')
      setContactInfo(defaultContact)
      setClaimSubmitted(true)

    } catch (err) {
      console.error('Submit claim/report error:', err)

      setClaimMessage(
        extractErrorMessage(
          err,
          isLostItem ? 'Failed to submit found report.' : 'Failed to submit claim.'
        )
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
      (item.category ?? '').toLowerCase().includes(cleanSearch) ||
      item.reporterName.toLowerCase().includes(cleanSearch)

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

                <div
                  className="item-image-container"
                  onClick={() => {
                    if (item.imageUrl) {
                      openLightbox(item.imageUrl, item.name)
                    }
                  }}
                  title={item.imageUrl ? 'Click to view full image' : undefined}
                  style={{
                    cursor: item.imageUrl ? 'zoom-in' : 'default',
                  }}
                >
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

                  <p>
                    <strong>Reported by:</strong> {item.reporterName}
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
              padding: '16px',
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
                maxHeight: '90dvh',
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
                <div style={{ position: 'relative', marginBottom: '12px' }}>
                  <img
                    src={selectedItem.imageUrl}
                    alt={selectedItem.name}
                    onClick={() =>
                      openLightbox(selectedItem.imageUrl!, selectedItem.name)
                    }
                    title="Click to enlarge image"
                    style={{
                      width: '100%',
                      maxHeight: '240px',
                      objectFit: 'cover',
                      borderRadius: '10px',
                      cursor: 'zoom-in',
                      display: 'block',
                    }}
                  />
                  <span
                    onClick={() =>
                      openLightbox(selectedItem.imageUrl!, selectedItem.name)
                    }
                    style={{
                      position: 'absolute',
                      bottom: '10px',
                      right: '10px',
                      background: 'rgba(15, 23, 42, 0.78)',
                      color: '#f8fafc',
                      fontSize: '12px',
                      fontWeight: 600,
                      padding: '4px 10px',
                      borderRadius: '6px',
                      cursor: 'zoom-in',
                    }}
                  >
                    🔍 Click to Zoom
                  </span>
                </div>
              )}

              <p className="item-category">
                {selectedItem.category} • {selectedItem.type}
              </p>

              <p>{selectedItem.description}</p>

              <div className="item-details">
                <p>
                  <strong>Reported by:</strong> {selectedItem.reporterName}
                </p>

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

              {/* FOUND ITEM CLAIM FORM */}
              {selectedItem.type === 'Found Item' && !selectedItem.isClaimed && (
                <div
                  style={{
                    marginTop: '20px',
                    padding: '18px',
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

              {/* LOST ITEM "I FOUND THIS" FORM */}
              {selectedItem.type === 'Lost Item' && !selectedItem.isClaimed && (
                <div
                  style={{
                    marginTop: '20px',
                    padding: '18px',
                    border: '1px solid #475569',
                    borderRadius: '10px'
                  }}
                >
                  {!showActionForm ? (
                    <button
                      type="button"
                      onClick={() => {
                        setShowActionForm(true)
                        setClaimMessage('')
                      }}
                      className="view-item-button"
                    >
                      Found
                    </button>
                  ) : (
                    <>
                      <h3>Found This Lost Item?</h3>

                      <p>
                        Let the admin/owner know where you found it and how to coordinate pickup.
                      </p>

                      <label>
                        Where and when did you find this item?
                      </label>

                      <textarea
                        value={claimDetails}
                        onChange={e => setClaimDetails(e.target.value)}
                        placeholder="Share where you found it, current safekeeping spot, or identifying details..."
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
                            ? 'Found Report Submitted'
                            : 'Mark as Found / Submit'}
                      </button>
                    </>
                  )}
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

        {/* FULL-SCREEN INTERACTIVE IMAGE LIGHTBOX (WHEEL + PINCH ZOOM + DRAG PAN) */}
        {lightboxImage && (
          <div
            ref={lightboxOverlayRef}
            onClick={closeLightbox}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0, 0, 0, 0.92)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems: 'center',
              padding: '16px',
              zIndex: 1200,
              userSelect: 'none',
              touchAction: zoomScale > 1 ? 'none' : 'pan-y',
            }}
          >
            {/* TOP CONTROLS BAR */}
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                position: 'relative',
                zIndex: 2,
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                alignItems: 'center',
                gap: '8px',
                background: 'rgba(30, 41, 59, 0.94)',
                border: '1px solid rgba(255, 255, 255, 0.16)',
                padding: '8px 14px',
                borderRadius: '24px',
                marginBottom: '12px',
                maxWidth: '94vw',
                color: '#f8fafc',
                fontSize: '13px',
                boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
              }}
            >
              <strong style={{ marginRight: '4px' }}>
                {lightboxImage.title}
              </strong>

              <button
                type="button"
                onClick={() => applyZoom(zoomScale - 0.25)}
                disabled={zoomScale <= MIN_ZOOM}
                title="Zoom Out (-)"
                style={{
                  background: '#334155',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '4px 10px',
                  cursor: zoomScale <= MIN_ZOOM ? 'not-allowed' : 'pointer',
                  opacity: zoomScale <= MIN_ZOOM ? 0.45 : 1,
                  fontWeight: 700,
                }}
              >
                −
              </button>

              <span style={{ minWidth: '48px', textAlign: 'center', fontWeight: 600 }}>
                {Math.round(zoomScale * 100)}%
              </span>

              <button
                type="button"
                onClick={() => applyZoom(zoomScale + 0.25)}
                disabled={zoomScale >= MAX_ZOOM}
                title="Zoom In (+)"
                style={{
                  background: '#334155',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '4px 10px',
                  cursor: zoomScale >= MAX_ZOOM ? 'not-allowed' : 'pointer',
                  opacity: zoomScale >= MAX_ZOOM ? 0.45 : 1,
                  fontWeight: 700,
                }}
              >
                +
              </button>

              {zoomScale !== 1 && (
                <button
                  type="button"
                  onClick={resetZoom}
                  title="Reset to 100% (0)"
                  style={{
                    background: '#475569',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '4px 10px',
                    cursor: 'pointer',
                    fontSize: '12px',
                    fontWeight: 600,
                  }}
                >
                  Reset
                </button>
              )}

              <button
                type="button"
                onClick={closeLightbox}
                aria-label="Close image zoom"
                title="Close (Esc)"
                style={{
                  background: '#dc2626',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '4px 10px',
                  cursor: 'pointer',
                  fontWeight: 700,
                  marginLeft: '2px',
                }}
              >
                ✕
              </button>
            </div>

            {/* ZOOMABLE & DRAGGABLE IMAGE STAGE */}
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '92vw',
                height: '74dvh',
                overflow: 'hidden',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                borderRadius: '12px',
              }}
            >
              <img
                src={lightboxImage.url}
                alt={lightboxImage.title}
                draggable={false}
                onMouseDown={handleMouseDown}
                onClick={() => {
                  if (didDragRef.current) {
                    didDragRef.current = false
                    return
                  }
                  if (zoomScale === 1) {
                    applyZoom(2)
                  } else {
                    resetZoom()
                  }
                }}
                style={{
                  maxWidth: '88vw',
                  maxHeight: '72dvh',
                  objectFit: 'contain',
                  borderRadius: '10px',
                  transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoomScale})`,
                  transformOrigin: 'center center',
                  transition: isDragging ? 'none' : 'transform 0.12s ease-out',
                  cursor:
                    zoomScale > 1
                      ? isDragging
                        ? 'grabbing'
                        : 'grab'
                      : 'zoom-in',
                  display: 'block',
                }}
              />
            </div>

            {/* HELPER HINT */}
            <span
              onClick={(e) => e.stopPropagation()}
              style={{
                marginTop: '10px',
                color: '#94a3b8',
                fontSize: '12px',
                textAlign: 'center',
                maxWidth: '92vw',
              }}
            >
              Scroll wheel or pinch to zoom (50%–400%) • Drag to move when zoomed • Click to toggle 200%
            </span>
          </div>
        )}

      </main>
    </div>
  )
}

export default BrowseItems