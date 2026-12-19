import { useEffect, useRef, useState } from "react";
import type { MouseEvent, TouchEvent, TouchList } from "react";
import { supabase } from "../lib/supabase";
import "./BrowseItems.css";

type BrowseItemsProps = {
  onBack: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
};

type DisplayItem = {
  id: string;
  name: string;
  category: string;
  type: "Found Item" | "Lost Item";
  location: string;
  date: string;
  dateValue: string;
  description: string;
  reporterName: string;
  isClaimed: boolean;
  imageUrl?: string;
};

type LightboxImage = {
  url: string;
  title: string;
};

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4.0;

function ThemeIcon({ darkMode }: { darkMode: boolean }) {
  return darkMode ? (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#fbbf24"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  ) : (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

function getTouchDistance(touches: TouchList) {
  const [a, b] = [touches[0], touches[1]];
  return Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY);
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (!err) return fallback;

  if (err instanceof Error && err.message) {
    return err.message;
  }

  if (typeof err === "object") {
    const record = err as {
      message?: unknown;
      details?: unknown;
      code?: unknown;
    };

    const msg =
      typeof record.message === "string" && record.message.trim()
        ? record.message.trim()
        : "";

    const details =
      typeof record.details === "string" && record.details.trim()
        ? record.details.trim()
        : "";

    const code =
      typeof record.code === "string" && record.code.trim()
        ? `[${record.code.trim()}] `
        : "";

    if (msg && details && !msg.includes(details)) {
      return `${code}${msg} (${details})`;
    }

    if (msg) {
      return `${code}${msg}`;
    }
  }

  return fallback;
}

const ITEMS_PER_PAGE = 8;

function getPageNumbers(currentPage: number, totalPages: number) {
  return Array.from(
    new Set([
      1,
      currentPage - 1,
      currentPage,
      currentPage + 1,
      totalPages,
    ]),
  )
    .filter((page) => page >= 1 && page <= totalPages)
    .sort((a, b) => a - b);
}

function BrowseItems({ onBack, darkMode, onToggleDarkMode }: BrowseItemsProps) {
  const [searchText, setSearchText] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);

  const [selectedStatus, setSelectedStatus] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [appliedFilters, setAppliedFilters] = useState({
    status: "",
    category: "",
    startDate: "",
    endDate: "",
  });

  const [selectedItem, setSelectedItem] = useState<DisplayItem | null>(null);
  const [lightboxImage, setLightboxImage] = useState<LightboxImage | null>(
    null,
  );
  const [zoomScale, setZoomScale] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const [items, setItems] = useState<DisplayItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [defaultContact, setDefaultContact] = useState("");

  const [showActionForm, setShowActionForm] = useState(false);
  const [claimDetails, setClaimDetails] = useState("");
  const [contactInfo, setContactInfo] = useState("");
  const [claimSubmitting, setClaimSubmitting] = useState(false);
  const [claimMessage, setClaimMessage] = useState("");
  const [claimSubmitted, setClaimSubmitted] = useState(false);

  const lightboxOverlayRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const didDragRef = useRef(false);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);

  useEffect(() => {
    let ignore = false;

    async function loadCurrentUserContact() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user || ignore) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("email")
        .eq("id", user.id)
        .maybeSingle();

      if (ignore) return;

      const resolvedContact = profile?.email || user.email || "";
      setDefaultContact(resolvedContact);
    }

    void loadCurrentUserContact();

    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    let ignore = false;

    async function fetchItems() {
      const { data, error } = await supabase
        .from("items")
        .select("*")
        .eq("is_claimed", false)
        .in("status", ["lost", "found"])
        .order("created_at", { ascending: false });

      if (ignore) return;

      if (error) {
        setError(error.message);
        setLoading(false);
        return;
      }

      const formattedItems: DisplayItem[] = (data || []).map((item) => ({
        id: item.id,
        name: item.item_name,
        category: item.category || "Others",
        type: item.status === "lost" ? "Lost Item" : "Found Item",
        location: item.location || "Not specified",
        date:
          item.date_lost_found ||
          (item.created_at
            ? new Date(item.created_at).toLocaleDateString()
            : "No date provided"),
        dateValue:
          item.date_lost_found ||
          (item.created_at ? item.created_at.slice(0, 10) : ""),
        description: item.description || "No extra details provided.",
        reporterName: item.reporter_name || "CTU Student",
        isClaimed: false,
        imageUrl: item.image_url || "",
      }));

      setItems(formattedItems);

      setSelectedItem((current) =>
        current && formattedItems.some((item) => item.id === current.id)
          ? current
          : null,
      );

      setLoading(false);
    }

    void fetchItems();

    const channel = supabase
      .channel("browse-items-realtime")
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "items",
        },
        () => {
          void fetchItems();
        },
      )
      .subscribe();

    return () => {
      ignore = true;
      void supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    if (!selectedItem && !lightboxImage) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (lightboxImage) {
          closeLightbox();
        } else if (selectedItem) {
          setSelectedItem(null);
        }
      } else if (lightboxImage) {
        if (e.key === "+" || e.key === "=") {
          applyZoom(zoomScale + 0.25);
        } else if (e.key === "-") {
          applyZoom(zoomScale - 0.25);
        } else if (e.key === "0") {
          resetZoom();
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedItem, lightboxImage, zoomScale]);

  useEffect(() => {
    const overlay = lightboxOverlayRef.current;

    if (!lightboxImage || !overlay) return;

    function handleWheel(e: WheelEvent) {
      e.preventDefault();

      const delta = -e.deltaY * 0.0015;

      setZoomScale((prev) => {
        const next = Math.min(
          MAX_ZOOM,
          Math.max(MIN_ZOOM, +(prev + delta).toFixed(2)),
        );

        if (next <= 1) {
          setPanOffset({ x: 0, y: 0 });
        }

        return next;
      });
    }

    overlay.addEventListener("wheel", handleWheel, { passive: false });

    return () => overlay.removeEventListener("wheel", handleWheel);
  }, [lightboxImage]);

  function applyZoom(target: number) {
    const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, +target.toFixed(2)));

    setZoomScale(clamped);

    if (clamped <= 1) {
      setPanOffset({ x: 0, y: 0 });
    }
  }

  function resetZoom() {
    setZoomScale(1);
    setPanOffset({ x: 0, y: 0 });
  }

  function openLightbox(url: string, title: string) {
    resetZoom();
    setLightboxImage({ url, title });
  }

  function closeLightbox() {
    setLightboxImage(null);
    resetZoom();
    setIsDragging(false);
    pinchStartDistRef.current = null;
  }

  function handleMouseDown(e: MouseEvent) {
    if (zoomScale <= 1) return;

    e.preventDefault();
    setIsDragging(true);
    didDragRef.current = false;

    dragStartRef.current = {
      x: e.clientX - panOffset.x,
      y: e.clientY - panOffset.y,
    };
  }

  function handleMouseMove(e: MouseEvent) {
    if (!isDragging) return;

    didDragRef.current = true;

    setPanOffset({
      x: e.clientX - dragStartRef.current.x,
      y: e.clientY - dragStartRef.current.y,
    });
  }

  function handleMouseUp() {
    setIsDragging(false);
  }

  function handleTouchStart(e: TouchEvent) {
    if (e.touches.length === 2) {
      setIsDragging(false);
      pinchStartDistRef.current = getTouchDistance(e.touches);
      pinchStartZoomRef.current = zoomScale;
    } else if (e.touches.length === 1 && zoomScale > 1) {
      setIsDragging(true);
      didDragRef.current = false;

      dragStartRef.current = {
        x: e.touches[0].clientX - panOffset.x,
        y: e.touches[0].clientY - panOffset.y,
      };
    }
  }

  function handleTouchMove(e: TouchEvent) {
    if (e.touches.length === 2 && pinchStartDistRef.current) {
      e.preventDefault();

      const currentDist = getTouchDistance(e.touches);
      const ratio = currentDist / pinchStartDistRef.current;

      applyZoom(pinchStartZoomRef.current * ratio);
    } else if (e.touches.length === 1 && isDragging && zoomScale > 1) {
      e.preventDefault();
      didDragRef.current = true;

      setPanOffset({
        x: e.touches[0].clientX - dragStartRef.current.x,
        y: e.touches[0].clientY - dragStartRef.current.y,
      });
    }
  }

  function handleTouchEnd() {
    pinchStartDistRef.current = null;
    setIsDragging(false);
  }

  function openItemDetails(item: DisplayItem) {
    setSelectedItem(item);
    setShowActionForm(item.type === "Lost Item");
    setClaimDetails("");
    setContactInfo(defaultContact);
    setClaimMessage("");
    setClaimSubmitted(false);
  }

  async function submitClaim() {
    if (!selectedItem || selectedItem.isClaimed) return;

    const isLostItem = selectedItem.type === "Lost Item";

    if (!claimDetails.trim()) {
      setClaimMessage(
        isLostItem
          ? "Please share where/when you found this item or details to help verify it."
          : "Please explain why this item belongs to you.",
      );
      return;
    }

    setClaimSubmitting(true);
    setClaimMessage("");

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      if (!user) {
        throw new Error(
          isLostItem
            ? "Please log in before reporting that you found this item."
            : "Please log in before submitting a claim.",
        );
      }

      const formattedDetails = isLostItem
        ? `[Found Report on Lost Item] ${claimDetails.trim()}`
        : claimDetails.trim();

      const { error } = await supabase.from("claims").insert({
        item_id: selectedItem.id,
        claimant_id: user.id,
        claim_details: formattedDetails,
        contact_info: contactInfo.trim() || null,
      });

      if (error) {
        if (error.code === "23505") {
          throw new Error(
            isLostItem
              ? "You already submitted a found report for this item."
              : "You already have a pending claim for this item.",
          );
        }

        throw error;
      }

      setClaimMessage(
        isLostItem
          ? "Your found-item report has been submitted for admin review!"
          : "Your claim request has been submitted successfully!",
      );

      setClaimDetails("");
      setContactInfo(defaultContact);
      setClaimSubmitted(true);
    } catch (err) {
      console.error("Submit claim/report error:", err);

      setClaimMessage(
        extractErrorMessage(
          err,
          isLostItem
            ? "Failed to submit found report."
            : "Failed to submit claim.",
        ),
      );
    } finally {
      setClaimSubmitting(false);
    }
  }

  const cleanSearch = searchText.trim().toLowerCase();

  const filteredItems = items.filter((item) => {
    const matchesStatus =
      !appliedFilters.status ||
      (appliedFilters.status === "lost" && item.type === "Lost Item") ||
      (appliedFilters.status === "found" && item.type === "Found Item");

    const matchesCategory =
      !appliedFilters.category ||
      item.category.trim().toLowerCase() ===
        appliedFilters.category.trim().toLowerCase();

    const matchesStartDate =
      !appliedFilters.startDate || item.dateValue >= appliedFilters.startDate;

    const matchesEndDate =
      !appliedFilters.endDate || item.dateValue <= appliedFilters.endDate;

    const matchesSearch =
      !cleanSearch ||
      item.name.toLowerCase().includes(cleanSearch) ||
      item.location.toLowerCase().includes(cleanSearch) ||
      item.description.toLowerCase().includes(cleanSearch) ||
      item.category.toLowerCase().includes(cleanSearch) ||
      item.reporterName.toLowerCase().includes(cleanSearch);

    return (
      matchesStatus &&
      matchesCategory &&
      matchesStartDate &&
      matchesEndDate &&
      matchesSearch
    );
  });

  function applyFilters() {
    setAppliedFilters({
      status: selectedStatus,
      category: selectedCategory,
      startDate,
      endDate,
    });
    setCurrentPage(1);
  }

  function clearFilters() {
    setSelectedStatus("");
    setSelectedCategory("");
    setStartDate("");
    setEndDate("");

    setAppliedFilters({
      status: "",
      category: "",
      startDate: "",
      endDate: "",
    });
    setCurrentPage(1);
  }

  const totalPages = Math.ceil(filteredItems.length / ITEMS_PER_PAGE);
  const safeCurrentPage =
    totalPages === 0 ? 1 : Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const paginatedItems = filteredItems.slice(startIndex, endIndex);
  const pageNumbers = getPageNumbers(safeCurrentPage, totalPages);

  return (
    <div className="browse-page">
      <header className="browse-header">
        <a href="#overview" className="brand">
          <span className="brand-icon">⌕</span>
          CTU <span>FindIT</span>
        </a>

        <div className="browse-header-actions">
          <button
            type="button"
            className="theme-toggle"
            onClick={onToggleDarkMode}
            title={darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              background: darkMode
                ? "rgba(255, 255, 255, 0.1)"
                : "rgba(23, 59, 87, 0.12)",
              color: darkMode ? "#f8fafc" : "#173b57",
              border: darkMode
                ? "1px solid rgba(255, 255, 255, 0.2)"
                : "1px solid rgba(23, 59, 87, 0.25)",
              borderRadius: "8px",
              padding: "8px 10px",
              cursor: "pointer",
            }}
          >
            <ThemeIcon darkMode={darkMode} />
          </button>

          <button type="button" onClick={onBack}>
            Back to Dashboard
          </button>
        </div>
      </header>

      <main className="browse-content">
        <h1>Browse Items</h1>

        <p className="browse-subtitle">
          View lost and found items reported around the campus.
        </p>

        <div className="browse-layout">
          <div className="browse-toolbar">
            <div className="browse-search-box">
              <span className="search-icon">⌕</span>

              <input
                type="text"
                placeholder="Search items, locations, categories..."
                value={searchText}
                onChange={(e) => {
                  setSearchText(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>

            <button
              type="button"
              className={`filter-toggle-button ${showFilters ? "active" : ""}`}
              onClick={() => setShowFilters(!showFilters)}
              aria-expanded={showFilters}
            >
              <span>☷</span>
              Filters
              <span className="filter-arrow">{showFilters ? "▲" : "▼"}</span>
            </button>
          </div>

          {showFilters && (
            <div className="browse-filter-panel">
              <div className="browse-filter-heading">
                <h3>Filter Items</h3>
                <p>Choose the filters you want to apply.</p>
              </div>

              <div className="browse-filter-controls">
                <div className="browse-filter-group">
                  <label htmlFor="statusFilter">Item Status</label>

                  <select
                    id="statusFilter"
                    value={selectedStatus}
                    onChange={(e) => setSelectedStatus(e.target.value)}
                  >
                    <option value="">All Statuses</option>
                    <option value="lost">Lost Items</option>
                    <option value="found">Found Items</option>
                  </select>
                </div>

                <div className="browse-filter-group">
                  <label htmlFor="categoryFilter">Category</label>

                  <select
                    id="categoryFilter"
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                  >
                    <option value="">All Categories</option>

                    {[...new Set(items.map((item) => item.category.trim()))]
                      .filter(Boolean)
                      .sort()
                      .map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="browse-filter-group">
                  <label htmlFor="startDate">From Date</label>

                  <input
                    id="startDate"
                    type="date"
                    value={startDate}
                    max={endDate || undefined}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>

                <div className="browse-filter-group">
                  <label htmlFor="endDate">To Date</label>

                  <input
                    id="endDate"
                    type="date"
                    value={endDate}
                    min={startDate || undefined}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="browse-filter-actions">
                <button
                  type="button"
                  className="apply-filter-button"
                  onClick={() => {
                    applyFilters();
                    setShowFilters(false);
                  }}
                  disabled={Boolean(
                    startDate && endDate && startDate > endDate,
                  )}
                >
                  Apply Filters
                </button>

                <button
                  type="button"
                  className="clear-filter-button"
                  onClick={clearFilters}
                >
                  Clear Filters
                </button>
              </div>
            </div>
          )}

          <section className="browse-results">
            <div className="browse-results-heading">
              <h2>Available Items</h2>
              <p>{filteredItems.length} item(s) found</p>
            </div>

            {loading && <p>Loading items...</p>}

            {error && (
              <p className="error-message">Failed to load items: {error}</p>
            )}

            {!loading && !error && filteredItems.length === 0 && (
              <div className="no-items-message">
                <h3>No items found</h3>
                <p>Try changing your search or filter settings.</p>
              </div>
            )}

            <div className="items-grid">
              {!loading &&
                !error &&
                paginatedItems.map((item) => (
                  <div className="browse-item-card" key={item.id}>
                    <span
                      className={
                        item.type === "Lost Item"
                          ? "item-type lost"
                          : "item-type found"
                      }
                    >
                      {item.type}
                    </span>

                    <div
                      className="item-image-container"
                      onClick={() => {
                        if (item.imageUrl) {
                          openLightbox(item.imageUrl, item.name);
                        }
                      }}
                      title={
                        item.imageUrl ? "Click to view full image" : undefined
                      }
                      style={{
                        cursor: item.imageUrl ? "zoom-in" : "default",
                      }}
                    >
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
                    <p className="item-description-preview">
                      {item.description}
                    </p>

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

            {!loading && !error && totalPages > 1 && (
              <div className="browse-pagination">
                <p className="pagination-info">
                  Showing {startIndex + 1}–
                  {Math.min(endIndex, filteredItems.length)} of{" "}
                  {filteredItems.length} items
                </p>

                <div className="pagination-controls">
                  <button
                    type="button"
                    className="pagination-button"
                    onClick={() =>
                      setCurrentPage((prev) => Math.max(1, prev - 1))
                    }
                    disabled={safeCurrentPage === 1}
                  >
                    Previous
                  </button>

                  {pageNumbers.map((page) => (
                    <button
                      type="button"
                      key={page}
                      className={`pagination-button ${
                        safeCurrentPage === page ? "active" : ""
                      }`}
                      onClick={() => setCurrentPage(page)}
                    >
                      {page}
                    </button>
                  ))}

                  <button
                    type="button"
                    className="pagination-button"
                    onClick={() =>
                      setCurrentPage((prev) => Math.min(totalPages, prev + 1))
                    }
                    disabled={safeCurrentPage === totalPages}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>

        {selectedItem && (
          <div
            className="browse-modal-overlay"
            onClick={() => setSelectedItem(null)}
          >
            <section
              className="browse-modal-card"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="browse-modal-header">
                <h2>{selectedItem.name}</h2>

                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  aria-label="Close modal"
                >
                  ✕
                </button>
              </div>

              {selectedItem.imageUrl && (
                <div className="browse-modal-image">
                  <img
                    src={selectedItem.imageUrl}
                    alt={selectedItem.name}
                    onClick={() =>
                      openLightbox(selectedItem.imageUrl!, selectedItem.name)
                    }
                    title="Click to enlarge image"
                  />

                  <span>🔍 Click to Zoom</span>
                </div>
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
                  <strong>Reported by:</strong> {selectedItem.reporterName}
                </p>

                <p>
                  <strong>Status:</strong> Open
                </p>
              </div>

              {!selectedItem.isClaimed && (
                <div className="browse-action-form">
                  <h3>
                    {showActionForm
                      ? "Report This Item as Found"
                      : "Claim This Item"}
                  </h3>

                  <p>
                    {showActionForm
                      ? "If you found this missing item, provide details to help the administrator verify your report."
                      : "Provide details to help the administrator verify that this item belongs to you."}
                  </p>

                  <label>
                    {showActionForm
                      ? "Where and when did you find this item?"
                      : "Why does this item belong to you?"}
                  </label>

                  <textarea
                    value={claimDetails}
                    onChange={(e) => setClaimDetails(e.target.value)}
                    placeholder={
                      showActionForm
                        ? "Describe where and when you found the item..."
                        : "Describe the item and details that can prove ownership..."
                    }
                    rows={4}
                    disabled={claimSubmitting || claimSubmitted}
                  />

                  <label>Contact Information (Optional)</label>

                  <input
                    type="text"
                    value={contactInfo}
                    onChange={(e) => setContactInfo(e.target.value)}
                    placeholder="Your contact number or email"
                    disabled={claimSubmitting || claimSubmitted}
                  />

                  {claimMessage && (
                    <p
                      className={
                        claimSubmitted
                          ? "claim-success-message"
                          : "claim-error-message"
                      }
                      role="status"
                    >
                      {claimMessage}
                    </p>
                  )}

                  <button
                    type="button"
                    className="view-item-button"
                    onClick={submitClaim}
                    disabled={
                      claimSubmitting || claimSubmitted || !claimDetails.trim()
                    }
                  >
                    {claimSubmitting
                      ? "Submitting..."
                      : claimSubmitted
                        ? "Submitted Successfully"
                        : showActionForm
                          ? "Submit Found Report"
                          : "Submit Claim Request"}
                  </button>
                </div>
              )}

              <button
                type="button"
                className="view-item-button"
                onClick={() => setSelectedItem(null)}
                style={{
                  marginTop: "16px",
                  background: "rgba(148, 163, 184, 0.16)",
                  color: "inherit",
                  border: "1px solid rgba(148, 163, 184, 0.35)",
                }}
              >
                Close Details
              </button>
            </section>
          </div>
        )}

        {lightboxImage && (
          <div
            ref={lightboxOverlayRef}
            className="browse-lightbox-overlay"
            onClick={closeLightbox}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            style={{
              touchAction: zoomScale > 1 ? "none" : "pan-y",
            }}
          >
            <div
              className="browse-lightbox-controls"
              onClick={(e) => e.stopPropagation()}
            >
              <strong>{lightboxImage.title}</strong>

              <button
                type="button"
                onClick={() => applyZoom(zoomScale - 0.25)}
                disabled={zoomScale <= MIN_ZOOM}
              >
                −
              </button>

              <span>{Math.round(zoomScale * 100)}%</span>

              <button
                type="button"
                onClick={() => applyZoom(zoomScale + 0.25)}
                disabled={zoomScale >= MAX_ZOOM}
              >
                +
              </button>

              {zoomScale !== 1 && (
                <button type="button" onClick={resetZoom}>
                  Reset
                </button>
              )}

              <button
                type="button"
                onClick={closeLightbox}
                aria-label="Close image zoom"
              >
                ✕
              </button>
            </div>

            <div
              className="browse-lightbox-stage"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={lightboxImage.url}
                alt={lightboxImage.title}
                draggable={false}
                onMouseDown={handleMouseDown}
                onClick={() => {
                  if (didDragRef.current) {
                    didDragRef.current = false;
                    return;
                  }

                  if (zoomScale === 1) {
                    applyZoom(2);
                  } else {
                    resetZoom();
                  }
                }}
                style={{
                  transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoomScale})`,
                  transition: isDragging ? "none" : "transform 0.12s ease-out",
                  cursor:
                    zoomScale > 1
                      ? isDragging
                        ? "grabbing"
                        : "grab"
                      : "zoom-in",
                }}
              />
            </div>

            <span className="browse-lightbox-hint">
              Scroll or pinch to zoom (50%–400%) • Drag to move when zoomed -
              Click image to toggle 200%
            </span>
          </div>
        )}
      </main>
    </div>
  );
}

export default BrowseItems;