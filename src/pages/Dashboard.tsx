import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { supabase } from "../lib/supabase";
import "./Dashboard.css";

type DashboardProps = {
  onLogout: () => void;
  onReportLost: () => void;
  onReportFound: () => void;
  onBrowseItems: () => void;

  darkMode: boolean;
  onToggleDarkMode: () => void;
};

type DashboardItem = {
  id: string;
  user_id: string;
  item_name: string;
  category: string | null;
  description: string | null;
  location: string;
  date_lost_found: string | null;
  status: "lost" | "found" | "claimed";
  created_at: string;
};

function Dashboard({
  onLogout,
  onReportLost,
  onReportFound,
  onBrowseItems,
  darkMode,
  onToggleDarkMode,
}: DashboardProps) {
  const [currentUser, setCurrentUser] = useState<{
    id: string;
    fullName: string;
    email: string;
  } | null>(null);

  const [allItems, setAllItems] = useState<DashboardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Student Feedback state
  const [fbCategory, setFbCategory] = useState("Suggestion");
  const [fbRating, setFbRating] = useState(5);
  const [fbMessage, setFbMessage] = useState("");
  const [fbSubmitting, setFbSubmitting] = useState(false);
  const [fbStatus, setFbStatus] = useState<{
    type: "error";
    text: string;
  } | null>(null);

  const [showFeedbackSuccess, setShowFeedbackSuccess] = useState(false);

  useEffect(() => {
    async function loadDashboard() {
      setLoading(true);
      setError("");

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        setError("Please log in again to view your reports.");
        setLoading(false);
        return;
      }

      setCurrentUser({
        id: user.id,
        fullName: user.user_metadata?.full_name || "Student",
        email: user.email || "",
      });

      const { data, error: itemsError } = await supabase
        .from("items")
        .select("*")
        .order("created_at", { ascending: false });

      if (itemsError) {
        console.error("Error loading reports:", itemsError.message);
        setError("Unable to load reports. Please try again.");
      } else {
        setAllItems((data || []) as DashboardItem[]);
      }

      setLoading(false);
    }

    loadDashboard();
  }, []);

  const lostCount = allItems.filter((item) => item.status === "lost").length;

  const foundCount = allItems.filter((item) => item.status === "found").length;

  const myItems = allItems;

  const recentItems = myItems.slice(0, 3);

  async function handleLogout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Logout error:", error.message);
      return;
    }

    onLogout();
  }

  async function handleFeedbackSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!fbMessage.trim()) return;

    setFbSubmitting(true);
    setFbStatus(null);

    try {
      const { error: insertError } = await supabase.from("feedback").insert({
        user_id: currentUser?.id ?? null,
        sender_name: currentUser?.fullName || "Student",
        sender_email: currentUser?.email || "No email",
        category: fbCategory,
        rating: fbRating,
        message: fbMessage.trim(),
        status: "new",
      });

      if (insertError) throw insertError;

      // Clear the feedback form
      setFbMessage("");
      setFbRating(5);
      setFbCategory("Suggestion");

      // Display success popup
      setShowFeedbackSuccess(true);
    } catch (err) {
      setFbStatus({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to submit feedback.",
      });
    } finally {
      setFbSubmitting(false);
    }
  }

  return (
    <div className="dashboard">
      {/* Navigation */}
      <motion.nav
        className="top-nav"
        initial={{ y: -60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6 }}
      >
        <a href="#overview" className="brand">
          <span className="brand-icon">⌕</span>
          CTU <span>FindIT</span>
        </a>

        <div className="nav-links">
          <a href="#overview" className="nav-active">
            Home
          </a>
          <a href="#actions">Services</a>
          <a href="#reports">My Reports</a>
          <a href="#feedback">Feedback</a>

          <button type="button" className="nav-browse" onClick={onBrowseItems}>
            Browse Items ↗
          </button>

          <button
            type="button"
            className="theme-toggle"
            onClick={onToggleDarkMode}
            title={darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
            aria-label={darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: "36px",
              height: "36px",
              padding: 0,
              borderRadius: "50%",
              border: "1px solid rgba(148, 163, 184, 0.25)",
              background: "rgba(148, 163, 184, 0.14)",
              color: darkMode ? "#fbbf24" : "#334155",
              cursor: "pointer",
            }}
          >
            {darkMode ? (
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
              </svg>
            ) : (
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
            )}
          </button>

          <button type="button" className="logout-btn" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </motion.nav>

      <main className="dashboard-main" id="overview">
        {/* Hero Section */}
        <motion.section
          className="hero-section"
          initial={{ opacity: 0, y: 35 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
        >
          <div className="hero-content">
            <span className="hero-tag">✦ CTU Danao Lost and Found Portal</span>

            <h1>
              Lost something?
              <br />
              <span>Let's find it.</span>
            </h1>

            <p>
              Your campus lost and found community starts here. Report missing
              belongings, discover found items, and help fellow students
              reconnect with their things.
            </p>

            <div className="hero-buttons">
              <button
                type="button"
                onClick={onReportLost}
                className="primary-btn"
              >
                Report Lost Item <span>↗</span>
              </button>
              <button
                type="button"
                onClick={onBrowseItems}
                className="secondary-btn"
              >
                Explore Items
              </button>
            </div>

            <div className="hero-note">
              <span className="online-dot"></span>
              {currentUser
                ? `Signed in as ${currentUser.fullName} (${currentUser.email})`
                : "Helping CTU students find what matters."}
            </div>
          </div>

          <motion.div
            className="hero-visual"
            animate={{ y: [0, -12, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          >
            <div className="visual-circle circle-one"></div>
            <div className="visual-circle circle-two"></div>

            <div className="floating-card card-top">
              <span>🎒</span>
              <div>
                <strong>Lost Backpack</strong>
                <small>Looking for an item?</small>
              </div>
            </div>

            <div className="search-illustration">
              <div className="search-icon">⌕</div>
              <h3>Find what's missing.</h3>
              <p>One campus. One community.</p>
              <div className="search-lines">
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>

            <div className="floating-card card-bottom">
              <span>✓</span>
              <div>
                <strong>Found something?</strong>
                <small>Help return it to its owner.</small>
              </div>
            </div>
          </motion.div>
        </motion.section>

        {/* Statistics */}
        <motion.section
          className="stats-container"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          <div className="stat-card">
            <span className="stat-icon blue-icon">⌕</span>
            <div>
              <h3>{loading ? "..." : lostCount}</h3>
              <p>Lost Items</p>
            </div>
          </div>

          <div className="stat-card">
            <span className="stat-icon green-icon">✓</span>
            <div>
              <h3>{loading ? "..." : foundCount}</h3>
              <p>Found Items</p>
            </div>
          </div>

          <div className="stat-card">
            <span className="stat-icon purple-icon">▤</span>
            <div>
              <h3>{loading ? "..." : myItems.length}</h3>
              <p>My Reports</p>
            </div>
          </div>
        </motion.section>

        {/* Quick Actions */}
        <section className="quick-actions" id="actions">
          <div className="section-heading">
            <div>
              <span className="section-label">WHAT WOULD YOU LIKE TO DO?</span>
              <h2>How can we help you?</h2>
            </div>
            <p>Choose an action to get started.</p>
          </div>

          <div className="action-container">
            <motion.div
              className="action-card lost-card"
              whileHover={{ y: -8 }}
              transition={{ duration: 0.25 }}
            >
              <div className="action-icon">🔎</div>
              <span className="action-number">01 / LOST</span>
              <h3>Lost an item?</h3>
              <p>
                Tell us what you lost and where you last saw it. Someone might
                have found it!
              </p>
              <button type="button" onClick={onReportLost}>
                Report Lost Item <span>↗</span>
              </button>
            </motion.div>

            <motion.div
              className="action-card found-card"
              whileHover={{ y: -8 }}
              transition={{ duration: 0.25 }}
            >
              <div className="action-icon">🎒</div>
              <span className="action-number">02 / FOUND</span>
              <h3>Found something?</h3>
              <p>
                Help a fellow student by reporting an item you found around the
                campus.
              </p>
              <button type="button" onClick={onReportFound}>
                Report Found Item <span>↗</span>
              </button>
            </motion.div>

            <motion.div
              className="action-card browse-card"
              whileHover={{ y: -8 }}
              transition={{ duration: 0.25 }}
            >
              <div className="action-icon">📦</div>
              <span className="action-number">03 / EXPLORE</span>
              <h3>Browse items</h3>
              <p>Explore lost and found reports submitted by other students.</p>
              <button type="button" onClick={onBrowseItems}>
                Browse All Items <span>↗</span>
              </button>
            </motion.div>
          </div>
        </section>

        {/* Recent Reports */}
        <motion.section
          className="recent-reports"
          id="reports"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          <div className="section-heading">
            <div>
              <span className="section-label">YOUR ACTIVITY</span>
              <h2>Recent reports</h2>
            </div>
            <button
              type="button"
              className="view-all-btn"
              onClick={onBrowseItems}
            >
              View all items ↗
            </button>
          </div>

          {loading ? (
            <div className="empty-reports">
              <h3>Loading reports...</h3>
            </div>
          ) : error ? (
            <div className="empty-reports">
              <h3>{error}</h3>
            </div>
          ) : recentItems.length === 0 ? (
            <div className="empty-reports">
              <div className="empty-icon">📋</div>
              <h3>No reports yet</h3>
              <p>Your submitted lost and found reports will appear here.</p>
            </div>
          ) : (
            <div className="items-grid">
              {recentItems.map((item) => (
                <div key={item.id} className="browse-item-card">
                  <span
                    className={
                      item.status === "lost"
                        ? "item-type lost"
                        : "item-type found"
                    }
                  >
                    {item.status === "lost"
                      ? "Lost Item"
                      : item.status === "found"
                        ? "Found Item"
                        : "Claimed Item"}
                  </span>

                  <h3>{item.item_name}</h3>
                  <p className="item-category">{item.category || "Others"}</p>
                  <p>{item.description || "No extra details provided."}</p>

                  <div className="item-details">
                    <p>
                      <strong>Location:</strong> {item.location}
                    </p>
                    <p>
                      <strong>Date:</strong>{" "}
                      {item.date_lost_found || "No date provided"}
                    </p>
                    <p>
                      <strong>Status:</strong>{" "}
                      {item.status === "claimed" ? "Claimed" : "Open"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.section>

        {/* Student Feedback Section */}
        <section className="recent-reports" id="feedback">
          <div className="section-heading">
            <div>
              <span className="section-label">HELP US IMPROVE</span>
              <h2>Send Feedback</h2>
            </div>
            <p>
              Report a bug, suggest a feature, or share your experience with CTU
              FindIT.
            </p>
          </div>

          <form
            onSubmit={handleFeedbackSubmit}
            className="browse-item-card"
            style={{
              maxWidth: "700px",
              margin: "0 auto",
              display: "flex",
              flexDirection: "column",
              gap: "14px",
            }}
          >
            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
              <div style={{ flex: 1, minWidth: "180px" }}>
                <label
                  style={{
                    display: "block",
                    fontWeight: 600,
                    marginBottom: "6px",
                  }}
                >
                  Category
                </label>
                <select
                  value={fbCategory}
                  onChange={(e) => setFbCategory(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "10px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                  }}
                >
                  <option value="Suggestion">Feature Suggestion</option>
                  <option value="Bug Report">Bug Report</option>
                  <option value="Claim Experience">
                    Claim / Return Experience
                  </option>
                  <option value="General">General Feedback</option>
                </select>
              </div>

              <div style={{ flex: 1, minWidth: "180px" }}>
                <label
                  style={{
                    display: "block",
                    fontWeight: 600,
                    marginBottom: "6px",
                  }}
                >
                  Rating
                </label>
                <select
                  value={fbRating}
                  onChange={(e) => setFbRating(Number(e.target.value))}
                  style={{
                    width: "100%",
                    padding: "10px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                  }}
                >
                  <option value={5}>★★★★★ (5 - Excellent)</option>
                  <option value={4}>★★★★☆ (4 - Good)</option>
                  <option value={3}>★★★☆☆ (3 - Okay)</option>
                  <option value={2}>★★☆☆☆ (2 - Needs Work)</option>
                  <option value={1}>★☆☆☆☆ (1 - Poor)</option>
                </select>
              </div>
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontWeight: 600,
                  marginBottom: "6px",
                }}
              >
                Message
              </label>
              <textarea
                rows={4}
                required
                placeholder="Write your feedback or suggestion here..."
                value={fbMessage}
                onChange={(e) => setFbMessage(e.target.value)}
                style={{
                  width: "100%",
                  padding: "12px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  resize: "vertical",
                }}
              />
            </div>

            {fbStatus && (
              <p
                style={{
                  color: "#dc2626",
                  fontWeight: 600,
                  margin: 0,
                }}
              >
                {fbStatus.text}
              </p>
            )}

            <button
              type="submit"
              className="primary-btn"
              disabled={fbSubmitting}
              style={{ alignSelf: "flex-start" }}
            >
              {fbSubmitting ? "Sending..." : "Submit Feedback ↗"}
            </button>
          </form>
        </section>

        {/* Footer */}
        <footer className="dashboard-footer">
          <p>© 2026 CTU FindIT. Made for the CTU Danao community.</p>
          <span>Lost it? Find it. Return it.</span>
        </footer>
      </main>

      {/* FEEDBACK SUCCESS POPUP */}
      {showFeedbackSuccess && (
        <motion.div
          className="feedback-modal-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            className={`feedback-success-modal ${darkMode ? "dark" : ""}`}
            initial={{ opacity: 0, scale: 0.8, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="feedback-success-title"
          >
            <div className="feedback-success-icon">✓</div>

            <h2 id="feedback-success-title">Feedback Submitted!</h2>

            <p>
              Thank you for sharing your thoughts with us. Your feedback has
              been successfully sent to the CTU FindIT administrators.
            </p>

            <button type="button" onClick={() => setShowFeedbackSuccess(false)}>
              Okay, Got It
            </button>
          </motion.div>
        </motion.div>
      )}
    </div>
  );
}

export default Dashboard;