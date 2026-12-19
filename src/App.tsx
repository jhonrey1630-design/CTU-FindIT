import { useState, useEffect, useRef } from "react";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import FoundItem from "./pages/FoundItem";
import BrowseItems from "./pages/BrowseItems";
import AdminDashboard from "./pages/AdminDashboard";
import { supabase } from "./lib/supabase";
import "./App.css";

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

function App() {
  const [page, setPage] = useState("home");
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const activeUserIdRef = useRef<string | null>(null);

  async function checkUserRole(userId: string) {
    const { data, error } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      console.error("Role checking error:", error);
      setUserRole(null);
      setPage("role-error");
      return;
    }

    if (!data) {
      setUserRole("student");
      setPage("dashboard");
      return;
    }

    if (data.role === "admin") {
      setUserRole("admin");
      setPage("admin");
    } else if (data.role === "student") {
      setUserRole("student");
      setPage("dashboard");
    } else {
      setUserRole(null);
      setPage("role-error");
    }
  }

  useEffect(() => {
    let mounted = true;

    async function initializeSession() {
      const { data, error } = await supabase.auth.getSession();

      if (error) {
        console.error("Session error:", error);
      }

      if (!mounted) return;

      if (data.session) {
        activeUserIdRef.current = data.session.user.id;
        await checkUserRole(data.session.user.id);
      } else {
        activeUserIdRef.current = null;
        setPage("home");
      }

      if (mounted) {
        setLoading(false);
      }
    }

    initializeSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) {
        if (activeUserIdRef.current === session.user.id) {
          return;
        }

        activeUserIdRef.current = session.user.id;
        setLoading(true);

        setTimeout(() => {
          if (mounted) {
            checkUserRole(session.user.id).finally(() => {
              if (mounted) setLoading(false);
            });
          }
        }, 0);
      }

      if (event === "SIGNED_OUT") {
        activeUserIdRef.current = null;
        setUserRole(null);
        setPage("home");
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const [darkMode, setDarkMode] = useState(
    localStorage.getItem("ctu-findit-theme") === "dark"
  );

  useEffect(() => {
    if (darkMode) {
      document.body.classList.add("dark-mode");
      localStorage.setItem("ctu-findit-theme", "dark");
    } else {
      document.body.classList.remove("dark-mode");
      localStorage.setItem("ctu-findit-theme", "light");
    }
  }, [darkMode]);

  const themeToggle = (
    <button
      type="button"
      className="theme-toggle"
      onClick={() => setDarkMode(!darkMode)}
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
  );

  const [lostTitle, setLostTitle] = useState("");
  const [lostCategory, setLostCategory] = useState("Personal Belongings");
  const [lostLocation, setLostLocation] = useState("");
  const [lostDate, setLostDate] = useState("");
  const [lostDetails, setLostDetails] = useState("");
  const [lostImage, setLostImage] = useState<File | null>(null);
  const [lostImagePreview, setLostImagePreview] = useState("");
  const [lostMessage, setLostMessage] = useState("");
  const [lostError, setLostError] = useState("");
  const [showLostSuccess, setShowLostSuccess] = useState(false);
  const [showFoundSuccess, setShowFoundSuccess] = useState(false);
  const [isSubmittingLost, setIsSubmittingLost] = useState(false);
  const lostFileInputRef = useRef<HTMLInputElement | null>(null);

  function handleLostImageChange(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setLostError("Please select a valid image file.");
      e.target.value = "";
      return;
    }

    setLostError("");
    setLostImage(file);

    if (lostImagePreview) {
      URL.revokeObjectURL(lostImagePreview);
    }

    setLostImagePreview(URL.createObjectURL(file));
  }

  function removeLostImage() {
    if (lostImagePreview) {
      URL.revokeObjectURL(lostImagePreview);
    }

    setLostImage(null);
    setLostImagePreview("");

    if (lostFileInputRef.current) {
      lostFileInputRef.current.value = "";
    }
  }

  async function handleLostSubmit(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    setLostError("");
    setLostMessage("");
    setIsSubmittingLost(true);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        setLostError("Please log in before reporting an item.");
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
        "CTU Student";

      let imageUrl: string | null = null;

      if (lostImage) {
        const safeFileName = lostImage.name.replace(
          /[^a-zA-Z0-9.-]/g,
          "_"
        );

        const filePath = `${user.id}/${crypto.randomUUID()}-${safeFileName}`;

        const { error: uploadError } = await supabase.storage
          .from("item-images")
          .upload(filePath, lostImage);

        if (uploadError) {
          setLostError("Image upload failed: " + uploadError.message);
          return;
        }

        const { data: publicUrlData } = supabase.storage
          .from("item-images")
          .getPublicUrl(filePath);

        imageUrl = publicUrlData.publicUrl;
      }

      const { error } = await supabase.from("items").insert({
        user_id: user.id,
        reporter_name: resolvedReporterName,
        item_name: lostTitle.trim(),
        category: lostCategory,
        location: lostLocation.trim(),
        date_lost_found: lostDate,
        description: lostDetails.trim(),
        item_kind: "lost",
        status: "lost",
        image_url: imageUrl,
      });

      if (error) {
        setLostError(error.message);
        return;
      }

      setLostMessage("");
      setLostTitle("");
      setLostCategory("Personal Belongings");
      setLostLocation("");
      setLostDate("");
      setLostDetails("");
      removeLostImage();

      setShowLostSuccess(true);
      setPage("browse-items");
    } catch (error) {
      console.error("Lost item submission error:", error);
      setLostError("Something went wrong. Please try again.");
    } finally {
      setIsSubmittingLost(false);
    }
  }

  if (loading) {
    return (
      <div
        style={{
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "15px",
          fontWeight: 500,
        }}
      >
        Loading your session...
      </div>
    );
  }

  if (page === "role-error") {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <h2>Account Access Error</h2>
          <p>
            We couldn't verify your account role.
            Please contact the administrator.
          </p>
          <button
            className="auth-button"
            onClick={async () => {
              await supabase.auth.signOut();
            }}
          >
            Logout
          </button>
        </div>
      </div>
    );
  }

  if (page === "login") {
    return (
      <Login
        onBack={() => setPage("home")}
        onRegister={() => setPage("register")}
        onLogin={() => {}}
      />
    );
  }

  if (page === "register") {
    return (
      <Register
        onLogin={() => setPage("login")}
        onBack={() => setPage("home")}
      />
    );
  }

  if (page === "admin" && userRole === "admin") {
    return (
      <AdminDashboard
        onLogout={async () => {
          await supabase.auth.signOut();
        }}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
      />
    );
  }

  if (page === "dashboard" && userRole === "student") {
    return (
      <Dashboard
        onLogout={async () => {
          await supabase.auth.signOut();
        }}
        onReportLost={() => {
          setLostError("");
          setLostMessage("");
          setShowLostSuccess(false);
          setPage("lost-item");
        }}
        onReportFound={() => setPage("found-item")}
        onBrowseItems={() => setPage("browse-items")}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
      />
    );
  }

  if (page === "lost-item" && userRole === "student") {
    return (
      <div className="found-page">
        <div className="found-container">
          <button
            type="button"
            className="found-back"
            onClick={() => setPage("dashboard")}
          >
            ← Back to Dashboard
          </button>

          <h1>Report Lost Item</h1>
          <p>
            Post a missing item so other CTU Danao students can help spot it.
          </p>

          <form onSubmit={handleLostSubmit}>
            <label>Item Name</label>
            <input
              type="text"
              placeholder="Example: Blue Water Bottle"
              value={lostTitle}
              onChange={(e) => setLostTitle(e.target.value)}
              required
            />

            <label>Category</label>
            <select
              value={lostCategory}
              onChange={(e) => setLostCategory(e.target.value)}
            >
              <option>Electronics</option>
              <option>Personal Belongings</option>
              <option>School Supplies</option>
              <option>Clothing</option>
              <option>Others</option>
            </select>

            <label>Last Seen Location</label>
            <input
              type="text"
              placeholder="Example: COT Building"
              value={lostLocation}
              onChange={(e) => setLostLocation(e.target.value)}
              required
            />

            <label>Date Lost</label>
            <input
              type="date"
              value={lostDate}
              onChange={(e) => setLostDate(e.target.value)}
              required
            />

            <label>Description</label>
            <textarea
              placeholder="Describe the item you lost..."
              rows={4}
              value={lostDetails}
              onChange={(e) => setLostDetails(e.target.value)}
              required
            />

            <label>
              Item Image <span>(Optional)</span>
            </label>

            <input
              ref={lostFileInputRef}
              type="file"
              accept="image/*"
              onChange={handleLostImageChange}
            />

            {lostImagePreview && (
              <div
                style={{
                  marginTop: "14px",
                  marginBottom: "18px",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-start",
                  gap: "12px",
                }}
              >
                <img
                  src={lostImagePreview}
                  alt="Lost item preview"
                  style={{
                    width: "100%",
                    maxWidth: "320px",
                    height: "auto",
                    maxHeight: "260px",
                    objectFit: "cover",
                    borderRadius: "10px",
                    display: "block",
                    border: "1px solid rgba(148, 163, 184, 0.35)",
                  }}
                />

                <button
                  type="button"
                  onClick={removeLostImage}
                  style={{
                    backgroundColor: darkMode
                      ? "rgba(239, 68, 68, 0.14)"
                      : "#fef2f2",
                    color: darkMode ? "#f87171" : "#dc2626",
                    border: darkMode
                      ? "1px solid rgba(248, 113, 113, 0.4)"
                      : "1px solid #fecaca",
                    padding: "9px 16px",
                    borderRadius: "8px",
                    fontSize: "13px",
                    fontWeight: 600,
                    letterSpacing: "0.01em",
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    transition: "all 0.2s ease",
                  }}
                >
                  ✕ Remove Image
                </button>
              </div>
            )}

            {lostError && (
              <p className="error-message">{lostError}</p>
            )}

            {lostMessage && (
              <p className="success-message">{lostMessage}</p>
            )}

            <button
              type="submit"
              className="found-submit"
              disabled={isSubmittingLost}
            >
              {isSubmittingLost
                ? "Submitting..."
                : "Submit Lost Item Report"}
            </button>
          </form>
        </div>

        {showLostSuccess && (
          <div className="lost-success-overlay">
            <div
              className={`lost-success-modal ${darkMode ? "dark" : ""}`}
              role="dialog"
              aria-modal="true"
              aria-labelledby="lost-success-title"
            >
              <div className="lost-success-icon">✓</div>

              <h2 id="lost-success-title">
                Lost Item Report Submitted!
              </h2>

              <p>
                Your lost item has been successfully reported.
                Other CTU Danao students can now view your report
                and help you find your missing belongings.
              </p>

              <button
                type="button"
                onClick={() => setShowLostSuccess(false)}
              >
                Okay, Got It
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (page === "found-item" && userRole === "student") {
    return (
      <FoundItem
        onBack={() => setPage("dashboard")}
        onSubmitted={() => {
          setShowFoundSuccess(true);
          setPage("browse-items");
        }}
      />
    );
  }

  if (page === "browse-items" && userRole === "student") {
    return (
      <>
        <BrowseItems
          onBack={() => setPage("dashboard")}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode(!darkMode)}
        />

        {showLostSuccess && (
          <div className="lost-success-overlay">
            <div
              className={`lost-success-modal ${darkMode ? "dark" : ""}`}
              role="dialog"
              aria-modal="true"
              aria-labelledby="lost-success-title"
            >
              <div className="lost-success-icon">✓</div>

              <h2 id="lost-success-title">
                Lost Item Report Submitted!
              </h2>

              <p>
                Your lost item has been successfully reported.
                You can now browse the reported items.
              </p>

              <button
                type="button"
                onClick={() => setShowLostSuccess(false)}
              >
                Okay, Got It
              </button>
            </div>
          </div>
        )}

        {showFoundSuccess && (
          <div className="lost-success-overlay">
            <div
              className={`lost-success-modal ${darkMode ? "dark" : ""}`}
              role="dialog"
              aria-modal="true"
              aria-labelledby="found-success-title"
            >
              <div className="lost-success-icon">✓</div>

              <h2 id="found-success-title">
                Found Item Report Submitted!
              </h2>

              <p>
                Thank you for reporting this found item!
                Other CTU Danao students can now view your report
                and hopefully recover their missing belongings.
              </p>

              <button
                type="button"
                onClick={() => setShowFoundSuccess(false)}
              >
                Okay, Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="app">
      <nav className="navbar">
        <h2 className="logo">CTU FindIT</h2>

        <div className="nav-links">
          <a href="#home">Home</a>
          <a href="#features">Features</a>
          <a href="#about">About</a>
          <a href="#contact">Contact</a>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
          }}
        >
          <button
            type="button"
            className="login-btn"
            onClick={() => {
              setMobileMenuOpen(false);
              setPage("login");
            }}
          >
            Login
          </button>
          {themeToggle}
          <button
            type="button"
            className="mobile-menu-btn"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? "✕" : "☰"}
          </button>
        </div>
      </nav>

      {mobileMenuOpen && (
        <div className="mobile-nav-drawer">
          <a href="#home" onClick={() => setMobileMenuOpen(false)}>
            Home
          </a>
          <a href="#features" onClick={() => setMobileMenuOpen(false)}>
            Features
          </a>
          <a href="#about" onClick={() => setMobileMenuOpen(false)}>
            About
          </a>
          <a href="#contact" onClick={() => setMobileMenuOpen(false)}>
            Contact
          </a>
        </div>
      )}

      <section className="hero" id="home">
        <div className="hero-content">
          <span className="tag">CTU Danao Campus</span>

          <h1>
            Lost Something?
            <br />
            <span>Find It Here.</span>
          </h1>

          <p>
            CTU FindIT helps students report lost items and find belongings
            reported by other students.
          </p>

          <div className="hero-buttons">
            <a href="#features" className="primary-btn">
              Explore Items
            </a>
            <a href="#about" className="secondary-btn">
              Learn More
            </a>
          </div>
        </div>
      </section>

      <section className="features" id="features">
        <h2>What Can You Do?</h2>
        <p className="section-description">
          A simple way to manage lost and found belongings.
        </p>

        <div className="feature-container">
          <div className="feature-card">
            <h3>Report Lost Items</h3>
            <p>Report belongings you have lost around the campus.</p>
          </div>

          <div className="feature-card">
            <h3>Report Found Items</h3>
            <p>Help other students by reporting items you have found.</p>
          </div>

          <div className="feature-card">
            <h3>Browse Items</h3>
            <p>Search and view items reported by other students.</p>
          </div>
        </div>
      </section>

      <section className="about" id="about">
        <h2>About CTU FindIT</h2>
        <p>
          CTU FindIT is a lost and found management system designed for
          students of Cebu Technological University - Danao Campus.
        </p>
      </section>

      <footer id="contact">
        <p>© 2026 CTU FindIT | CTU Danao Campus</p>
      </footer>
    </div>
  );
}

export default App;