import { useState, useEffect } from "react";
import { supabase } from "../../lib/supabase";

export type ItemKind = "lost" | "found";

export type SupabaseItem = {
  id: string;
  item_name: string;
  status: string;
  created_at: string;
  category?: string | null;
  location?: string | null;
  description?: string | null;
  date_lost_found?: string | null;
  image_url?: string | null;
  reporter_name?: string | null;
  contact_info?: string | null;
  user_id?: string | null;
  is_claimed?: boolean | null;
  [key: string]: unknown;
};

type AdminItemsSectionProps = {
  kind: ItemKind;
};

const secondaryButtonStyle: React.CSSProperties = {
  background: "rgba(148, 163, 184, 0.16)",
  color: "inherit",
  border: "1px solid rgba(148, 163, 184, 0.35)",
  padding: "8px 12px",
  borderRadius: "6px",
  cursor: "pointer",
  fontWeight: 500,
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "10px 12px",
  margin: "6px 0 14px",
  borderRadius: "6px",
  fontSize: "14px",
  boxSizing: "border-box",
};

const labelStyle: React.CSSProperties = {
  display: "block",
  fontWeight: 600,
  fontSize: "14px",
};

function getTodayDateString(): string {
  return new Date().toISOString().split("T")[0];
}

function getReadableError(err: unknown, fallback: string): string {
  if (err && typeof err === "object" && "message" in err) {
    const msg = String((err as { message?: unknown }).message || "").trim();
    if (msg) return msg;
  }
  return fallback;
}

function AdminItemsSection({ kind }: AdminItemsSectionProps) {
  const [items, setItems] = useState<SupabaseItem[]>([]);
  const [oppositeItems, setOppositeItems] = useState<SupabaseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Track dark mode dynamically via body class
  const [isDark, setIsDark] = useState(() =>
    typeof document !== "undefined"
      ? document.body.classList.contains("dark-mode")
      : false,
  );

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(document.body.classList.contains("dark-mode"));
    });
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, []);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "active" | "returned" | "all"
  >("active");
  const [categoryFilter, setCategoryFilter] = useState("All");

  // Modals & Form States
  const [selectedItem, setSelectedItem] = useState<SupabaseItem | null>(null);
  const [editingItem, setEditingItem] = useState<SupabaseItem | null>(null);
  const [deletingItem, setDeletingItem] = useState<SupabaseItem | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Add / Edit Form Fields
  const [formItemName, setFormItemName] = useState("");
  const [formCategory, setFormCategory] = useState("Personal Belongings");
  const [formLocation, setFormLocation] = useState("");
  const [formDate, setFormDate] = useState(getTodayDateString());
  const [formDescription, setFormDescription] = useState("");
  const [formStatus, setFormStatus] = useState<string>(kind);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState("");

  const sectionLabel = kind === "lost" ? "Lost" : "Found";
  const oppositeKind: ItemKind = kind === "lost" ? "found" : "lost";

  // Adaptive theme styles for modals & inputs
  const modalCardStyle: React.CSSProperties = {
    background: isDark ? "#1e293b" : "#ffffff",
    color: isDark ? "#f1f5f9" : "#1e293b",
    border: isDark ? "1px solid #334155" : "1px solid #e2e8f0",
    padding: "25px",
    borderRadius: "12px",
    width: "100%",
    maxWidth: "460px",
    boxShadow: isDark
      ? "0 20px 45px rgba(0, 0, 0, 0.5)"
      : "0 20px 45px rgba(15, 23, 42, 0.2)",
  };

  const modalInputStyle: React.CSSProperties = {
    ...inputStyle,
    background: isDark ? "#0f172a" : "#ffffff",
    color: isDark ? "#f8fafc" : "#1e293b",
    border: isDark ? "1px solid #475569" : "1px solid #cbd5e1",
  };

  const modalHeadingColor = isDark ? "#f8fafc" : "#0f172a";
  const subtleTextColor = isDark ? "#94a3b8" : "#64748b";
  const dividerColor = isDark ? "#334155" : "#e2e8f0";

  // Lint-safe initial load
  useEffect(() => {
    let ignore = false;

    async function loadInitialItems() {
      try {
        const [primaryRes, oppositeRes] = await Promise.all([
          supabase
            .from("items")
            .select("*")
            .in("status", [kind, "returned"])
            .order("created_at", { ascending: false }),
          supabase
            .from("items")
            .select("id, item_name, category, location, status, created_at")
            .eq("status", oppositeKind)
            .order("created_at", { ascending: false }),
        ]);

        if (ignore) return;

        if (primaryRes.error) throw primaryRes.error;
        if (oppositeRes.error) throw oppositeRes.error;

        setItems((primaryRes.data as SupabaseItem[]) ?? []);
        setOppositeItems((oppositeRes.data as SupabaseItem[]) ?? []);
      } catch (err) {
        if (!ignore) {
          setError(getReadableError(err, `Failed to load ${kind} items.`));
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    loadInitialItems();

    return () => {
      ignore = true;
    };
  }, [kind, oppositeKind]);

  // Manual refresh handler
  async function refreshItems() {
    setLoading(true);
    setError("");

    try {
      const [primaryRes, oppositeRes] = await Promise.all([
        supabase
          .from("items")
          .select("*")
          .in("status", [kind, "returned"])
          .order("created_at", { ascending: false }),
        supabase
          .from("items")
          .select("id, item_name, category, location, status, created_at")
          .eq("status", oppositeKind)
          .order("created_at", { ascending: false }),
      ]);

      if (primaryRes.error) throw primaryRes.error;
      if (oppositeRes.error) throw oppositeRes.error;

      setItems((primaryRes.data as SupabaseItem[]) ?? []);
      setOppositeItems((oppositeRes.data as SupabaseItem[]) ?? []);
    } catch (err) {
      setError(getReadableError(err, `Failed to refresh ${kind} items.`));
    } finally {
      setLoading(false);
    }
  }

  // Match by meaningful item-name keywords
  function getPotentialMatches(item: SupabaseItem): SupabaseItem[] {
    const stopWords = new Set([
      "the",
      "and",
      "for",
      "with",
      "nako",
      "ang",
      "mga",
    ]);
    const words = item.item_name
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 3 && !stopWords.has(w));

    if (words.length === 0) return [];

    return oppositeItems.filter((candidate) => {
      const candidateWords = candidate.item_name
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 3 && !stopWords.has(w));

      return words.some((w) =>
        candidateWords.some(
          (cw) => cw === w || cw.includes(w) || w.includes(cw),
        ),
      );
    });
  }

  // Quick status toggle (e.g., mark as Returned or reopen)
  async function handleQuickStatusChange(
    item: SupabaseItem,
    newStatus: string,
  ) {
    setActionLoading(true);
    setError("");

    try {
      const isReturned = newStatus === "returned";
      const updates: Record<string, unknown> = {
        status: newStatus,
      };

      if ("is_claimed" in item) {
        updates.is_claimed = isReturned;
      }

      const { error: updateError } = await supabase
        .from("items")
        .update(updates)
        .eq("id", item.id);

      if (updateError) {
        console.error("Supabase status update error:", updateError);
        throw new Error(updateError.message || "Failed to update item status.");
      }

      await refreshItems();
      if (selectedItem?.id === item.id) {
        setSelectedItem({ ...item, ...updates });
      }
    } catch (err) {
      setError(getReadableError(err, "Failed to update item status."));
    } finally {
      setActionLoading(false);
    }
  }

  // Open Add Modal
  function openAddModal() {
    setFormItemName("");
    setFormCategory("Personal Belongings");
    setFormLocation("");
    setFormDate(getTodayDateString());
    setFormDescription("");
    setFormStatus(kind);
    setActionError("");
    setIsAddModalOpen(true);
  }

  // Create new item manually as Admin
  async function handleCreateItem() {
    if (!formItemName.trim()) {
      setActionError("Item name is required.");
      return;
    }

    setActionLoading(true);
    setActionError("");

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        setActionError("Please log in again before adding an item.");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", user.id)
        .maybeSingle();

      const resolvedReporterName =
        profile?.full_name?.trim() ||
        (typeof user.user_metadata?.full_name === "string"
          ? user.user_metadata.full_name.trim()
          : "") ||
        "Administrator";

      const payload: Record<string, unknown> = {
        user_id: user.id,
        reporter_name: resolvedReporterName,
        item_name: formItemName.trim(),
        category: formCategory.trim() || "Others",
        location: formLocation.trim() || "Not specified",
        date_lost_found: formDate || getTodayDateString(),
        description: formDescription.trim() || null,
        status: formStatus,
      };

      const { error: insertError } = await supabase
        .from("items")
        .insert([payload]);

      if (insertError) {
        console.error("Supabase insert error:", insertError);
        throw insertError;
      }

      setIsAddModalOpen(false);
      await refreshItems();
    } catch (err) {
      setActionError(getReadableError(err, "Failed to add item."));
    } finally {
      setActionLoading(false);
    }
  }

  // Open Edit Modal
  function openEditModal(item: SupabaseItem) {
    setEditingItem(item);
    setFormItemName(item.item_name || "");
    setFormCategory(item.category || "Personal Belongings");
    setFormLocation(item.location || "");
    setFormDate(
      item.date_lost_found
        ? String(item.date_lost_found).split("T")[0]
        : getTodayDateString(),
    );
    setFormDescription(item.description || "");
    setFormStatus(item.status || kind);
    setActionError("");
  }

  // Save Edited Item
  async function handleSaveEdit() {
    if (!editingItem) return;

    if (!formItemName.trim()) {
      setActionError("Item name is required.");
      return;
    }

    setActionLoading(true);
    setActionError("");

    try {
      const updates: Record<string, unknown> = {
        item_name: formItemName.trim(),
        status: formStatus,
      };

      if ("category" in editingItem)
        updates.category = formCategory.trim() || null;
      if ("location" in editingItem)
        updates.location = formLocation.trim() || null;
      if ("date_lost_found" in editingItem && formDate)
        updates.date_lost_found = formDate;
      if ("description" in editingItem)
        updates.description = formDescription.trim() || null;

      const { error: updateError } = await supabase
        .from("items")
        .update(updates)
        .eq("id", editingItem.id);

      if (updateError) throw updateError;

      setEditingItem(null);
      await refreshItems();
    } catch (err) {
      setActionError(getReadableError(err, "Failed to update item."));
    } finally {
      setActionLoading(false);
    }
  }

  // Delete Item
  async function handleConfirmDelete() {
    if (!deletingItem) return;

    setActionLoading(true);
    setActionError("");

    try {
      const { error: deleteError } = await supabase
        .from("items")
        .delete()
        .eq("id", deletingItem.id);

      if (deleteError) throw deleteError;

      setDeletingItem(null);
      await refreshItems();
    } catch (err) {
      setActionError(getReadableError(err, "Failed to delete item."));
    } finally {
      setActionLoading(false);
    }
  }

  // Derived KPI counts
  const activeCount = items.filter((i) => i.status === kind).length;
  const returnedCount = items.filter((i) => i.status === "returned").length;
  const matchedCount = items.filter(
    (i) => i.status === kind && getPotentialMatches(i).length > 0,
  ).length;

  // Unique categories present in data
  const categories = [
    "All",
    ...Array.from(
      new Set(
        items
          .map((i) => i.category)
          .filter((c): c is string => Boolean(c && c.trim())),
      ),
    ),
  ];

  // Filtered rows
  const filteredItems = items.filter((item) => {
    const matchesStatus =
      statusFilter === "all"
        ? true
        : statusFilter === "active"
          ? item.status === kind
          : item.status === "returned";

    const matchesCategory =
      categoryFilter === "All" ||
      (item.category || "Uncategorized") === categoryFilter;

    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      item.item_name.toLowerCase().includes(q) ||
      (item.location ?? "").toLowerCase().includes(q) ||
      (item.category ?? "").toLowerCase().includes(q) ||
      (item.reporter_name ?? "").toLowerCase().includes(q);

    return matchesStatus && matchesCategory && matchesSearch;
  });

  return (
    <>
      {/* KPI SUMMARY STRIP */}
      <section className="admin-stats">
        <div className="admin-card">
          <h3>Active {sectionLabel}</h3>
          <h1>{loading ? "..." : activeCount}</h1>
          <p>Currently open reports</p>
        </div>

        <div className="admin-card">
          <h3>Returned / Resolved</h3>
          <h1>{loading ? "..." : returnedCount}</h1>
          <p>Completed handovers</p>
        </div>

        <div className="admin-card">
          <h3>Possible Matches</h3>
          <h1>{loading ? "..." : matchedCount}</h1>
          <p>Matched with {oppositeKind} reports</p>
        </div>
      </section>

      {/* MAIN MANAGEMENT CARD */}
      <section className="admin-content-card">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <h2 style={{ margin: 0 }}>
            {sectionLabel} Items Directory ({filteredItems.length})
          </h2>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button
              onClick={openAddModal}
              style={{
                background: "#1e3a8a",
                color: "#ffffff",
                border: "none",
                padding: "9px 14px",
                borderRadius: "6px",
                cursor: "pointer",
                fontWeight: 600,
              }}
            >
              + Log {sectionLabel} Item
            </button>

            <button
              onClick={refreshItems}
              disabled={loading}
              style={secondaryButtonStyle}
            >
              {loading ? "Loading..." : "Refresh"}
            </button>
          </div>
        </div>

        {/* SEARCH & FILTER BAR */}
        <div
          style={{
            display: "flex",
            gap: "12px",
            margin: "20px 0",
            flexWrap: "wrap",
          }}
        >
          <input
            type="text"
            placeholder={`Search ${kind} item name, location, or reporter...`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              flex: "1 1 260px",
              padding: "10px 12px",
              borderRadius: "6px",
              fontSize: "14px",
              boxSizing: "border-box",
            }}
          />

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "active" | "returned" | "all")
            }
            style={{
              padding: "10px 12px",
              borderRadius: "6px",
              fontSize: "14px",
              cursor: "pointer",
            }}
          >
            <option value="active">Status: Open ({sectionLabel})</option>
            <option value="returned">Status: Returned</option>
            <option value="all">Status: All</option>
          </select>

          {categories.length > 1 && (
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              style={{
                padding: "10px 12px",
                borderRadius: "6px",
                fontSize: "14px",
                cursor: "pointer",
              }}
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  Category: {cat}
                </option>
              ))}
            </select>
          )}
        </div>

        {error && <p className="error-message">{error}</p>}

        {loading ? (
          <p style={{ color: subtleTextColor }}>Loading {kind} items...</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                marginTop: "10px",
              }}
            >
              <thead>
                <tr>
                  <th style={{ textAlign: "left", padding: "12px" }}>
                    Item Name
                  </th>
                  <th style={{ textAlign: "left", padding: "12px" }}>
                    Category / Location
                  </th>
                  <th style={{ textAlign: "left", padding: "12px" }}>Status</th>
                  <th style={{ textAlign: "left", padding: "12px" }}>
                    Match Check
                  </th>
                  <th style={{ textAlign: "left", padding: "12px" }}>
                    Date Reported
                  </th>
                  <th style={{ textAlign: "left", padding: "12px" }}>
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      style={{ padding: "16px", color: subtleTextColor }}
                    >
                      No {kind} items match the current filter.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => {
                    const matches =
                      item.status === kind ? getPotentialMatches(item) : [];
                    const isReturned = item.status === "returned";

                    return (
                      <tr key={item.id}>
                        <td style={{ padding: "12px", fontWeight: 600 }}>
                          {item.item_name}
                        </td>

                        <td style={{ padding: "12px" }}>
                          <div style={{ fontWeight: 500 }}>
                            {item.category || "General"}
                          </div>
                          {item.location && (
                            <small style={{ color: subtleTextColor }}>
                              {item.location}
                            </small>
                          )}
                        </td>

                        <td style={{ padding: "12px" }}>
                          <span
                            style={{
                              display: "inline-block",
                              padding: "4px 10px",
                              borderRadius: "999px",
                              fontSize: "12px",
                              fontWeight: 600,
                              textTransform: "capitalize",
                              background: isReturned
                                ? "#dcfce7"
                                : kind === "lost"
                                  ? "#fee2e2"
                                  : "#dbeafe",
                              color: isReturned
                                ? "#166534"
                                : kind === "lost"
                                  ? "#991b1b"
                                  : "#1e40af",
                            }}
                          >
                            {item.status}
                          </span>
                        </td>

                        <td style={{ padding: "12px" }}>
                          {matches.length > 0 ? (
                            <span
                              style={{
                                display: "inline-block",
                                padding: "4px 10px",
                                borderRadius: "999px",
                                fontSize: "12px",
                                fontWeight: 600,
                                background: "#fef3c7",
                                color: "#92400e",
                              }}
                            >
                              {matches.length} possible {oppositeKind}
                            </span>
                          ) : (
                            <span
                              style={{
                                color: subtleTextColor,
                                fontSize: "13px",
                              }}
                            >
                              —
                            </span>
                          )}
                        </td>

                        <td style={{ padding: "12px" }}>
                          {new Date(item.created_at).toLocaleDateString()}
                        </td>

                        <td style={{ padding: "12px", whiteSpace: "nowrap" }}>
                          <button
                            onClick={() => setSelectedItem(item)}
                            style={secondaryButtonStyle}
                          >
                            Details
                          </button>

                          <button
                            onClick={() => openEditModal(item)}
                            style={{
                              ...secondaryButtonStyle,
                              marginLeft: "6px",
                            }}
                          >
                            Edit
                          </button>

                          {!isReturned ? (
                            <button
                              onClick={() =>
                                handleQuickStatusChange(item, "returned")
                              }
                              disabled={actionLoading}
                              style={{
                                marginLeft: "6px",
                                background: "#16a34a",
                                color: "#ffffff",
                                border: "none",
                                padding: "8px 12px",
                                borderRadius: "6px",
                                cursor: "pointer",
                                fontWeight: 500,
                              }}
                            >
                              Mark Returned
                            </button>
                          ) : (
                            <button
                              onClick={() =>
                                handleQuickStatusChange(item, kind)
                              }
                              disabled={actionLoading}
                              style={{
                                ...secondaryButtonStyle,
                                marginLeft: "6px",
                              }}
                            >
                              Reopen
                            </button>
                          )}

                          <button
                            onClick={() => {
                              setDeletingItem(item);
                              setActionError("");
                            }}
                            style={{
                              marginLeft: "6px",
                              background: "#dc2626",
                              color: "#ffffff",
                              border: "none",
                              padding: "8px 12px",
                              borderRadius: "6px",
                              cursor: "pointer",
                              fontWeight: 500,
                            }}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ITEM DETAILS MODAL */}
      {selectedItem && (
        <div
          onClick={() => setSelectedItem(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.65)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: "20px",
            zIndex: 1000,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              ...modalCardStyle,
              maxWidth: "500px",
              maxHeight: "85vh",
              overflowY: "auto",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <h2 style={{ margin: 0, color: modalHeadingColor }}>
                {selectedItem.item_name}
              </h2>
              <button
                onClick={() => setSelectedItem(null)}
                style={secondaryButtonStyle}
              >
                Close
              </button>
            </div>

            <hr
              style={{
                border: "none",
                borderTop: `1px solid ${dividerColor}`,
                margin: "14px 0",
              }}
            />

            {selectedItem.image_url && (
              <img
                src={selectedItem.image_url}
                alt={selectedItem.item_name}
                style={{
                  width: "100%",
                  maxHeight: "220px",
                  objectFit: "cover",
                  borderRadius: "8px",
                  marginBottom: "14px",
                }}
              />
            )}

            <p>
              <strong>Status:</strong>{" "}
              <span style={{ textTransform: "capitalize" }}>
                {selectedItem.status}
              </span>
            </p>
            <p>
              <strong>Category:</strong> {selectedItem.category || "General"}
            </p>
            <p>
              <strong>Location:</strong>{" "}
              {selectedItem.location || "Not specified"}
            </p>
            <p>
              <strong>Date Reported:</strong>{" "}
              {new Date(selectedItem.created_at).toLocaleString()}
            </p>
            {selectedItem.reporter_name && (
              <p>
                <strong>Reported By:</strong> {selectedItem.reporter_name}
              </p>
            )}
            {selectedItem.contact_info && (
              <p>
                <strong>Contact Info:</strong> {selectedItem.contact_info}
              </p>
            )}
            {selectedItem.description && (
              <p>
                <strong>Description:</strong> {selectedItem.description}
              </p>
            )}

            {/* Potential Matches Section */}
            {selectedItem.status === kind && (
              <div
                style={{
                  marginTop: "16px",
                  paddingTop: "12px",
                  borderTop: `1px solid ${dividerColor}`,
                }}
              >
                <h3 style={{ marginBottom: "8px", color: modalHeadingColor }}>
                  Potential {oppositeKind === "found" ? "Found" : "Lost"}{" "}
                  Matches
                </h3>
                {getPotentialMatches(selectedItem).length === 0 ? (
                  <p style={{ color: subtleTextColor, fontSize: "14px" }}>
                    No matching {oppositeKind} items found yet.
                  </p>
                ) : (
                  <ul style={{ paddingLeft: "18px", margin: 0 }}>
                    {getPotentialMatches(selectedItem).map((match) => (
                      <li key={match.id} style={{ marginBottom: "6px" }}>
                        <strong>{match.item_name}</strong>{" "}
                        {match.location ? `(${match.location})` : ""} —{" "}
                        {new Date(match.created_at).toLocaleDateString()}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ADD / EDIT MODAL */}
      {(isAddModalOpen || editingItem) && (
        <div
          onClick={() => {
            if (!actionLoading) {
              setIsAddModalOpen(false);
              setEditingItem(null);
            }
          }}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.65)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: "20px",
            zIndex: 1001,
          }}
        >
          <div onClick={(e) => e.stopPropagation()} style={modalCardStyle}>
            <h2 style={{ marginTop: 0, color: modalHeadingColor }}>
              {editingItem
                ? `Edit ${sectionLabel} Item`
                : `Log New ${sectionLabel} Item`}
            </h2>

            <label style={labelStyle}>Item Name *</label>
            <input
              type="text"
              value={formItemName}
              onChange={(e) => setFormItemName(e.target.value)}
              placeholder="e.g., Black Aquaflask 32oz"
              style={modalInputStyle}
            />

            <label style={labelStyle}>Category</label>
            <input
              type="text"
              value={formCategory}
              onChange={(e) => setFormCategory(e.target.value)}
              placeholder="e.g., Personal Belongings, ID / Cards, Electronics"
              style={modalInputStyle}
            />

            <label style={labelStyle}>Campus Location</label>
            <input
              type="text"
              value={formLocation}
              onChange={(e) => setFormLocation(e.target.value)}
              placeholder="e.g., COT, Centrum, Oval"
              style={modalInputStyle}
            />

            <label style={labelStyle}>
              Date {sectionLabel === "Lost" ? "Lost" : "Found"}
            </label>
            <input
              type="date"
              value={formDate}
              onChange={(e) => setFormDate(e.target.value)}
              style={modalInputStyle}
            />

            <label style={labelStyle}>Status</label>
            <select
              value={formStatus}
              onChange={(e) => setFormStatus(e.target.value)}
              style={modalInputStyle}
            >
              <option value="lost">Lost</option>
              <option value="found">Found</option>
              <option value="returned">Returned</option>
            </select>

            <label style={labelStyle}>Description / Notes</label>
            <textarea
              rows={3}
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              placeholder="Color, distinguishing marks, or custody location..."
              style={modalInputStyle}
            />

            {actionError && (
              <p
                style={{
                  color: isDark ? "#f87171" : "#dc2626",
                  fontSize: "13px",
                  margin: "4px 0 8px",
                  fontWeight: 600,
                }}
              >
                {actionError}
              </p>
            )}

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: "10px",
                marginTop: "12px",
              }}
            >
              <button
                onClick={() => {
                  setIsAddModalOpen(false);
                  setEditingItem(null);
                }}
                disabled={actionLoading}
                style={secondaryButtonStyle}
              >
                Cancel
              </button>

              <button
                onClick={editingItem ? handleSaveEdit : handleCreateItem}
                disabled={actionLoading || !formItemName.trim()}
                style={{
                  background: "#1e3a8a",
                  color: "#ffffff",
                  border: "none",
                  padding: "8px 14px",
                  borderRadius: "6px",
                  cursor: "pointer",
                  fontWeight: 600,
                }}
              >
                {actionLoading
                  ? "Saving..."
                  : editingItem
                    ? "Save Changes"
                    : "Add Item"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deletingItem && (
        <div
          onClick={() => {
            if (!actionLoading) setDeletingItem(null);
          }}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.65)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: "20px",
            zIndex: 1002,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ ...modalCardStyle, maxWidth: "440px" }}
          >
            <h2 style={{ marginTop: 0, color: modalHeadingColor }}>
              Delete Item
            </h2>
            <p>Are you sure you want to delete this record?</p>
            <p>
              <strong>Item:</strong> {deletingItem.item_name}
            </p>
            <p style={{ color: isDark ? "#f87171" : "#dc2626" }}>
              This action cannot be undone and will permanently remove the item
              from the database.
            </p>

            {actionError && (
              <p
                style={{
                  color: isDark ? "#f87171" : "#dc2626",
                  fontSize: "13px",
                  margin: "4px 0 8px",
                  fontWeight: 600,
                }}
              >
                {actionError}
              </p>
            )}

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: "10px",
                marginTop: "20px",
              }}
            >
              <button
                onClick={() => setDeletingItem(null)}
                disabled={actionLoading}
                style={secondaryButtonStyle}
              >
                Cancel
              </button>

              <button
                onClick={handleConfirmDelete}
                disabled={actionLoading}
                style={{
                  background: "#dc2626",
                  color: "#ffffff",
                  border: "none",
                  padding: "8px 14px",
                  borderRadius: "6px",
                  cursor: "pointer",
                  fontWeight: 600,
                }}
              >
                {actionLoading ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default AdminItemsSection;
