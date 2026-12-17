import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import "./AdminClaimsSection.css";

type Claim = {
  id: string;
  item_id: string;
  claimant_id: string;
  claim_details: string;
  contact_info: string | null;
  status: string;
  admin_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
};

type Item = {
  id: string;
  item_name: string;
  description: string | null;
  category: string | null;
  location: string | null;
  date_lost_found: string | null;
  status: string | null;
  image_url: string | null;
};

type Profile = {
  id: string;
  full_name: string | null;
  email: string | null;
  student_id: string | null;
};

type ClaimDisplay = Claim & {
  item: Item | null;
  claimant: Profile | null;
};

function isFoundReportSubmission(claim: {
  claim_details: string;
  item: Item | null;
}): boolean {
  return (
    claim.item?.status === "lost" ||
    claim.claim_details.trim().startsWith("[Found Report on Lost Item]")
  );
}

function formatSubmissionDetails(claim: {
  claim_details: string;
  item: Item | null;
}): string {
  const cleaned = claim.claim_details
    .replace(/^\[Found Report on Lost Item\]\s*/i, "")
    .trim();
  return cleaned || "No details provided.";
}

function formatReportedDate(value: string | null): string {
  if (!value) return "Unavailable";
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]) - 1;
    const day = Number(dateOnlyMatch[3]);
    return new Date(year, month, day).toLocaleDateString();
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString();
}

function AdminClaimsSection() {
  const [claims, setClaims] = useState<ClaimDisplay[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const fetchClaims = useCallback(async () => {
    setLoading(true);
    setError("");

    const { data: claimData, error: claimError } = await supabase
      .from("claims")
      .select("*")
      .order("created_at", { ascending: false });

    if (claimError) {
      setError(claimError.message);
      setLoading(false);
      return;
    }

    const claimRows = (claimData ?? []) as Claim[];

    if (claimRows.length === 0) {
      setClaims([]);
      setLoading(false);
      return;
    }

    const itemIds = [...new Set(claimRows.map((claim) => claim.item_id))];
    const claimantIds = [
      ...new Set(claimRows.map((claim) => claim.claimant_id)),
    ];

    const [itemResult, profileResult] = await Promise.all([
      supabase
        .from("items")
        .select(
          "id, item_name, description, category, location, date_lost_found, status, image_url",
        )
        .in("id", itemIds),

      supabase
        .from("profiles")
        .select("id, full_name, email, student_id")
        .in("id", claimantIds),
    ]);

    if (itemResult.error) {
      setError(`Could not load item information: ${itemResult.error.message}`);
      setLoading(false);
      return;
    }

    if (profileResult.error) {
      setError(
        `Could not load user information: ${profileResult.error.message}`,
      );
      setLoading(false);
      return;
    }

    const itemRows = (itemResult.data ?? []) as Item[];
    const profileRows = (profileResult.data ?? []) as Profile[];

    const itemMap = new Map(itemRows.map((item) => [item.id, item]));
    const profileMap = new Map(
      profileRows.map((profile) => [profile.id, profile]),
    );

    const combinedClaims: ClaimDisplay[] = claimRows.map((claim) => ({
      ...claim,
      item: itemMap.get(claim.item_id) ?? null,
      claimant: profileMap.get(claim.claimant_id) ?? null,
    }));

    setClaims(combinedClaims);
    setLoading(false);
  }, []);

  useEffect(() => {
    let ignore = false;

    Promise.resolve().then(async () => {
      if (!ignore) {
        await fetchClaims();
      }
    });

    return () => {
      ignore = true;
    };
  }, [fetchClaims]);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(""), 4000);
    return () => window.clearTimeout(timer);
  }, [message]);

  const handleReview = async (
    claimId: string,
    newStatus: "approved" | "rejected",
  ) => {
    const claim = claims.find((c) => c.id === claimId);

    if (!claim) {
      setError("Submission not found.");
      return;
    }

    const isFoundReport = isFoundReportSubmission(claim);
    const submissionLabel = isFoundReport ? "found report" : "claim";
    const actionLabel = newStatus === "approved" ? "approve" : "reject";

    const confirmation = window.confirm(
      `Are you sure you want to ${actionLabel} this ${submissionLabel}?`,
    );

    if (!confirmation) return;

    setUpdatingId(claimId);
    setError("");
    setMessage("");

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      setError("Could not identify the logged-in admin.");
      setUpdatingId(null);
      return;
    }

    if (newStatus === "approved") {
      const { error: itemError } = await supabase
        .from("items")
        .update({ is_claimed: true })
        .eq("id", claim.item_id);

      if (itemError) {
        setError(`Could not update item: ${itemError.message}`);
        setUpdatingId(null);
        return;
      }
    }

    const { error: updateError } = await supabase
      .from("claims")
      .update({
        status: newStatus,
        admin_notes: notes[claimId] ?? claim.admin_notes ?? "",
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", claimId);

    if (updateError) {
      if (newStatus === "approved") {
        const { error: rollbackError } = await supabase
          .from("items")
          .update({ is_claimed: false })
          .eq("id", claim.item_id);

        if (rollbackError) {
          setError(
            `Update failed: ${updateError.message}. Item rollback failed: ${rollbackError.message}`,
          );
          setUpdatingId(null);
          return;
        }
      }

      setError(updateError.message);
      setUpdatingId(null);
      return;
    }

    setMessage(
      newStatus === "approved"
        ? isFoundReport
          ? "Found report approved and lost item marked as resolved."
          : "Claim approved and item marked as claimed."
        : isFoundReport
          ? "Found report successfully rejected."
          : "Claim successfully rejected.",
    );

    setUpdatingId(null);
    await fetchClaims();
  };

  const filteredClaims = claims.filter((claim) => {
    if (filter === "All") return true;
    return claim.status.toLowerCase() === filter.toLowerCase();
  });

  const pendingCount = claims.filter(
    (claim) => claim.status.toLowerCase() === "pending",
  ).length;

  return (
    <section className="admin-claims-section">
      <div className="claims-heading">
        <div>
          <h2>Manage Claims &amp; Found Reports</h2>
          <p>
            Review and manage submitted ownership claims and lost-item found
            reports.
          </p>
        </div>

        <button
          type="button"
          className="claims-refresh-btn"
          onClick={() => void fetchClaims()}
          disabled={loading}
        >
          Refresh
        </button>
      </div>

      <div className="claims-summary">
        <div className="claims-summary-card">
          <span>Total Submissions</span>
          <strong>{claims.length}</strong>
        </div>

        <div className="claims-summary-card">
          <span>Pending Review</span>
          <strong>{pendingCount}</strong>
        </div>

        <div className="claims-summary-card">
          <span>Approved</span>
          <strong>
            {claims.filter((c) => c.status.toLowerCase() === "approved").length}
          </strong>
        </div>

        <div className="claims-summary-card">
          <span>Rejected</span>
          <strong>
            {claims.filter((c) => c.status.toLowerCase() === "rejected").length}
          </strong>
        </div>
      </div>

      <div className="claims-filter">
        <label htmlFor="claim-filter">Filter submissions:</label>
        <select
          id="claim-filter"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        >
          <option value="All">All Submissions</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {error && <p className="claims-error">{error}</p>}
      {message && (
        <div className="claims-success" role="status">
          <span>{message}</span>
          <button
            type="button"
            className="claims-toast-close"
            onClick={() => setMessage("")}
            aria-label="Dismiss notification"
          >
            ✕
          </button>
        </div>
      )}

      {loading ? (
        <p className="claims-empty">Loading submissions...</p>
      ) : filteredClaims.length === 0 ? (
        <p className="claims-empty">No submissions found.</p>
      ) : (
        <div className="claims-list">
          {filteredClaims.map((claim) => {
            const isFoundReport = isFoundReportSubmission(claim);
            const cleanedDetails = formatSubmissionDetails(claim);

            return (
              <article className="claim-card" key={claim.id}>
                <div className="claim-card-header">
                  <div>
                    <h3>{claim.item?.item_name ?? "Unknown Item"}</h3>
                    <small>
                      {isFoundReport
                        ? "Found Report on Lost Item"
                        : "Ownership Claim on Found Item"}{" "}
                      • Submitted: {new Date(claim.created_at).toLocaleString()}
                    </small>
                  </div>

                  <span
                    className={`claim-status ${claim.status.toLowerCase()}`}
                  >
                    {claim.status}
                  </span>
                </div>

                <div className="claim-details-grid">
                  <div>
                    <h4>
                      {isFoundReport
                        ? "Finder Information"
                        : "Claimant Information"}
                    </h4>
                    <p>
                      <strong>Name:</strong>{" "}
                      {claim.claimant?.full_name ?? "Unavailable"}
                    </p>
                    <p>
                      <strong>Email:</strong>{" "}
                      {claim.claimant?.email ?? "Unavailable"}
                    </p>
                    <p>
                      <strong>Student ID:</strong>{" "}
                      {claim.claimant?.student_id ?? "Unavailable"}
                    </p>
                    <p>
                      <strong>Contact:</strong>{" "}
                      {claim.contact_info || "Not provided"}
                    </p>
                  </div>

                  <div>
                    <h4>Item Information</h4>
                    <p>
                      <strong>Category:</strong>{" "}
                      {claim.item?.category ?? "Unavailable"}
                    </p>
                    <p>
                      <strong>Location:</strong>{" "}
                      {claim.item?.location ?? "Unavailable"}
                    </p>
                    <p>
                      <strong>Date:</strong>{" "}
                      {formatReportedDate(claim.item?.date_lost_found ?? null)}
                    </p>
                    <p>
                      <strong>Description:</strong>{" "}
                      {claim.item?.description ?? "No description"}
                    </p>
                  </div>
                </div>

                {claim.item?.image_url && (
                  <div className="claim-item-image">
                    <img
                      src={claim.item.image_url}
                      alt={claim.item.item_name}
                    />
                  </div>
                )}

                <div className="claim-submitted-details">
                  <h4>{isFoundReport ? "Report Details" : "Claim Details"}</h4>
                  <p>{cleanedDetails}</p>
                </div>

                <div className="claim-admin-notes">
                  <label htmlFor={`notes-${claim.id}`}>Admin Notes</label>
                  <textarea
                    id={`notes-${claim.id}`}
                    value={notes[claim.id] ?? claim.admin_notes ?? ""}
                    onChange={(event) =>
                      setNotes((previous) => ({
                        ...previous,
                        [claim.id]: event.target.value,
                      }))
                    }
                    placeholder={
                      isFoundReport
                        ? "Write notes about this found report..."
                        : "Write notes about this claim..."
                    }
                    disabled={claim.status.toLowerCase() !== "pending"}
                  />
                </div>

                {claim.status.toLowerCase() === "pending" ? (
                  <div className="claim-actions">
                    <button
                      type="button"
                      className="claim-approve-btn"
                      onClick={() => void handleReview(claim.id, "approved")}
                      disabled={updatingId === claim.id}
                    >
                      {updatingId === claim.id ? "Processing..." : "Approve"}
                    </button>

                    <button
                      type="button"
                      className="claim-reject-btn"
                      onClick={() => void handleReview(claim.id, "rejected")}
                      disabled={updatingId === claim.id}
                    >
                      {updatingId === claim.id ? "Processing..." : "Reject"}
                    </button>
                  </div>
                ) : (
                  <p className="claim-reviewed">
                    Reviewed:{" "}
                    {claim.reviewed_at
                      ? new Date(claim.reviewed_at).toLocaleString()
                      : "Date unavailable"}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default AdminClaimsSection;
