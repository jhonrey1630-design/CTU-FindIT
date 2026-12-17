import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import "./AdminDashboard.css";
import AdminItemsSection from "../components/admin/AdminItemsSection";
import AdminClaimsSection from "../components/admin/AdminClaimsSection";

type AdminDashboardProps = {
  onLogout: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
};

type RecentItem = {
  id: string;
  item_name: string;
  status: string;
  created_at: string;
};

type ItemAnalytics = {
  category: string | null;
  status: string;
  item_kind: "lost" | "found" | null;
  date_lost_found: string;
};

type UserProfile = {
  id: string;
  full_name: string;
  email: string;
  student_id: string | null;
  role: string;
};

type FeedbackItem = {
  id: string;
  sender_name: string;
  sender_email: string;
  category: string;
  rating: number;
  message: string;
  status: "new" | "reviewed";
  created_at: string;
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

function ThemeIcon({ darkMode }: { darkMode: boolean }) {
  return darkMode ? (
    <svg
      width="15"
      height="15"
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
      width="15"
      height="15"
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

function AdminDashboard({
  onLogout,
  darkMode,
  onToggleDarkMode,
}: AdminDashboardProps) {
  const [activePage, setActivePage] = useState("Dashboard");
  const [categoryMode, setCategoryMode] = useState<"lost" | "found">("lost");

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [deletingUser, setDeletingUser] = useState<UserProfile | null>(null);

  const [editName, setEditName] = useState("");
  const [editStudentId, setEditStudentId] = useState("");
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState("");

  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const [usersLoading, setUsersLoading] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [usersError, setUsersError] = useState("");

  // Feedback state
  const [feedbackList, setFeedbackList] = useState<FeedbackItem[]>([]);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackFilter, setFeedbackFilter] = useState<
    "all" | "new" | "reviewed"
  >("all");
  const [feedbackError, setFeedbackError] = useState("");

  // Settings state
  const [adminUserId, setAdminUserId] = useState<string | null>(null);
  const [adminName, setAdminName] = useState("Administrator");
  const [adminEmail, setAdminEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalUsers: 0,
    lostItems: 0,
    foundItems: 0,
    returnedItems: 0,
    pendingClaims: 0,
    approvedClaims: 0,
  });

  const [recentItems, setRecentItems] = useState<RecentItem[]>([]);
  const [error, setError] = useState("");

  const menuItems = [
    "Dashboard",
    "Manage Users",
    "Lost Items",
    "Found Items",
    "Manage Claims",
    "Feedback",
    "Settings",
  ];

  const [itemAnalytics, setItemAnalytics] = useState<ItemAnalytics[]>([]);

  async function loadAdminProfile() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    setAdminUserId(user.id);
    setAdminEmail(user.email || "");

    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.full_name) {
      setAdminName(profile.full_name);
    } else if (user.user_metadata?.full_name) {
      setAdminName(user.user_metadata.full_name);
    }
  }

  async function fetchDashboardData() {
    setLoading(true);
    setError("");

    try {
      const [
        usersResult,
        lostResult,
        foundResult,
        returnedResult,
        pendingClaimsResult,
        approvedClaimsResult,
        recentResult,
        itemAnalyticsResult,
      ] = await Promise.all([
        supabase.from("profiles").select("*", { count: "exact", head: true }),

        supabase
          .from("items")
          .select("*", { count: "exact", head: true })
          .eq("status", "lost"),

        supabase
          .from("items")
          .select("*", { count: "exact", head: true })
          .eq("status", "found"),

        supabase
          .from("items")
          .select("*", { count: "exact", head: true })
          .or("is_claimed.eq.true,status.eq.returned"),

        supabase
          .from("claims")
          .select("*", { count: "exact", head: true })
          .eq("status", "pending"),

        supabase
          .from("claims")
          .select("*", { count: "exact", head: true })
          .eq("status", "approved"),

        supabase
          .from("items")
          .select("id, item_name, status, created_at")
          .order("created_at", { ascending: false })
          .limit(5),

        supabase
          .from("items")
          .select("category, status, item_kind, date_lost_found"),
      ]);

      const results = [
        usersResult,
        lostResult,
        foundResult,
        returnedResult,
        pendingClaimsResult,
        approvedClaimsResult,
        recentResult,
        itemAnalyticsResult,
      ];

      const failedResult = results.find((result) => result.error);
      if (failedResult?.error) throw failedResult.error;

      setStats({
        totalUsers: usersResult.count ?? 0,
        lostItems: lostResult.count ?? 0,
        foundItems: foundResult.count ?? 0,
        returnedItems: returnedResult.count ?? 0,
        pendingClaims: pendingClaimsResult.count ?? 0,
        approvedClaims: approvedClaimsResult.count ?? 0,
      });

      setRecentItems(recentResult.data ?? []);
      setItemAnalytics((itemAnalyticsResult.data ?? []) as ItemAnalytics[]);
    } catch (err) {
      console.error("Dashboard loading error:", err);
      setError(
        err instanceof Error ? err.message : "Failed to load dashboard data.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function fetchUsers() {
    setUsersLoading(true);
    setUsersError("");

    try {
      const [profilesResult, rolesResult] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, full_name, email, student_id")
          .order("full_name", { ascending: true }),

        supabase.from("user_roles").select("user_id, role"),
      ]);

      if (profilesResult.error) throw profilesResult.error;
      if (rolesResult.error) throw rolesResult.error;

      const roleMap = new Map(
        (rolesResult.data ?? []).map((item) => [item.user_id, item.role]),
      );

      const formattedUsers: UserProfile[] = (profilesResult.data ?? []).map(
        (user) => ({
          ...user,
          role: roleMap.get(user.id) ?? "student",
        }),
      );

      setUsers(formattedUsers);
    } catch (err) {
      console.error("Users loading error:", err);
      setUsersError(
        err instanceof Error ? err.message : "Failed to load users.",
      );
    } finally {
      setUsersLoading(false);
    }
  }

  async function fetchFeedback() {
    setFeedbackLoading(true);
    setFeedbackError("");

    try {
      const { data, error } = await supabase
        .from("feedback")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setFeedbackList((data ?? []) as FeedbackItem[]);
    } catch (err) {
      console.error("Feedback loading error:", err);
      setFeedbackError(
        err instanceof Error ? err.message : "Failed to load feedback.",
      );
    } finally {
      setFeedbackLoading(false);
    }
  }

  async function toggleFeedbackStatus(item: FeedbackItem) {
    const nextStatus = item.status === "new" ? "reviewed" : "new";
    const { error } = await supabase
      .from("feedback")
      .update({ status: nextStatus })
      .eq("id", item.id);

    if (!error) {
      setFeedbackList((prev) =>
        prev.map((fb) =>
          fb.id === item.id ? { ...fb, status: nextStatus } : fb,
        ),
      );
    }
  }

  async function deleteFeedback(id: string) {
    if (!confirm("Delete this feedback entry?")) return;
    const { error } = await supabase.from("feedback").delete().eq("id", id);
    if (!error) {
      setFeedbackList((prev) => prev.filter((fb) => fb.id !== id));
    }
  }

  async function handleSaveAdminProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!adminUserId || !adminName.trim()) return;

    setSettingsSaving(true);
    setSettingsMsg(null);

    try {
      const { error: profileError } = await supabase
        .from("profiles")
        .update({ full_name: adminName.trim() })
        .eq("id", adminUserId);

      if (profileError) throw profileError;

      await supabase.auth.updateUser({
        data: { full_name: adminName.trim() },
      });

      setSettingsMsg({
        type: "success",
        text: "Admin profile updated successfully!",
      });
    } catch (err) {
      setSettingsMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update profile.",
      });
    } finally {
      setSettingsSaving(false);
    }
  }

  async function handleChangeAdminPassword(
    e: React.FormEvent<HTMLFormElement>,
  ) {
    e.preventDefault();
    setSettingsMsg(null);

    if (newPassword.length < 6) {
      setSettingsMsg({
        type: "error",
        text: "New password must be at least 6 characters.",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setSettingsMsg({ type: "error", text: "Passwords do not match." });
      return;
    }

    setSettingsSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) throw error;

      setNewPassword("");
      setConfirmPassword("");
      setSettingsMsg({
        type: "success",
        text: "Password updated successfully!",
      });
    } catch (err) {
      setSettingsMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update password.",
      });
    } finally {
      setSettingsSaving(false);
    }
  }

  async function saveUserChanges() {
    if (!editingUser) return;

    if (!editName.trim()) {
      setEditError("Full name is required.");
      return;
    }

    setEditLoading(true);
    setEditError("");

    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: editName.trim(),
          student_id: editStudentId.trim() || null,
        })
        .eq("id", editingUser.id);

      if (error) throw error;

      await fetchUsers();
      setEditingUser(null);
      alert("User information updated successfully!");
    } catch (err) {
      console.error("Update user error:", err);
      setEditError(
        err instanceof Error ? err.message : "Failed to update user.",
      );
    } finally {
      setEditLoading(false);
    }
  }

  function openEditUser(user: UserProfile) {
    setEditingUser(user);
    setEditName(user.full_name || "");
    setEditStudentId(user.student_id || "");
    setEditError("");
  }

  async function deleteUser() {
    if (!deletingUser) return;

    setDeleteLoading(true);
    setDeleteError("");

    try {
      const { data, error } = await supabase.functions.invoke("smooth-task", {
        body: {
          userId: deletingUser.id,
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      await fetchUsers();
      await fetchDashboardData();
      setDeletingUser(null);
      alert("User account deleted successfully!");
    } catch (err) {
      console.error("Delete user error:", err);
      setDeleteError(
        err instanceof Error ? err.message : "Failed to delete user.",
      );
    } finally {
      setDeleteLoading(false);
    }
  }

  function openDeleteUser(user: UserProfile) {
    setDeletingUser(user);
    setDeleteError("");
  }

  useEffect(() => {
    let ignore = false;

    Promise.resolve().then(async () => {
      if (!ignore) {
        await loadAdminProfile();
      }
    });

    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    let ignore = false;

    if (activePage === "Dashboard") {
      Promise.resolve().then(async () => {
        if (!ignore) {
          await fetchDashboardData();
        }
      });
    }

    if (activePage === "Manage Users") {
      Promise.resolve().then(async () => {
        if (!ignore) {
          await fetchUsers();
        }
      });
    }

    if (activePage === "Feedback") {
      Promise.resolve().then(async () => {
        if (!ignore) {
          await fetchFeedback();
        }
      });
    }

    return () => {
      ignore = true;
    };
  }, [activePage]);

  const filteredUsers = users.filter((user) => {
    const search = userSearch.toLowerCase();

    return (
      user.full_name?.toLowerCase().includes(search) ||
      user.email?.toLowerCase().includes(search) ||
      user.student_id?.toLowerCase().includes(search)
    );
  });

  const students = filteredUsers.filter((user) => user.role === "student");
  const administrators = filteredUsers.filter((user) => user.role === "admin");

  const filteredFeedback = feedbackList.filter((item) =>
    feedbackFilter === "all" ? true : item.status === feedbackFilter,
  );

  const lostOnlyAnalytics = itemAnalytics.filter(
    (item) => item.item_kind === "lost",
  );

  const dailyLostReports = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (6 - index));

    const dateKey = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-");

    const count = lostOnlyAnalytics.filter((item) => {
      const reportedDate = new Date(item.date_lost_found);

      const reportedKey = [
        reportedDate.getFullYear(),
        String(reportedDate.getMonth() + 1).padStart(2, "0"),
        String(reportedDate.getDate()).padStart(2, "0"),
      ].join("-");

      return reportedKey === dateKey;
    }).length;

    return {
      date,
      label: date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      count,
    };
  });

  const standardCategories = [
    "Electronics",
    "Personal Belongings",
    "School Supplies",
    "Clothing",
    "Others",
  ];

  const modeAnalytics = itemAnalytics.filter(
    (item) => item.status === categoryMode,
  );
  const totalModeReports = modeAnalytics.length;

  const categoryCounts = standardCategories
    .map((category) => {
      const count = modeAnalytics.filter(
        (item) => (item.category?.trim() || "Others") === category,
      ).length;
      const share =
        totalModeReports > 0 ? Math.round((count / totalModeReports) * 100) : 0;

      return { category, count, share };
    })
    .sort((a, b) => b.count - a.count);

  const targetSectionPage =
    categoryMode === "lost" ? "Lost Items" : "Found Items";

  return (
    <div className="admin-container">
      {/* SIDEBAR */}
      <aside className="admin-sidebar">
        <h2>CTU FindIT</h2>
        <p className="admin-label">ADMIN PANEL</p>

        <nav>
          {menuItems.map((item) => (
            <button
              key={item}
              className={activePage === item ? "active" : ""}
              onClick={() => setActivePage(item)}
            >
              {item}
            </button>
          ))}
        </nav>

        <button className="admin-logout" onClick={onLogout}>
          Logout
        </button>
      </aside>

      {/* MAIN CONTENT */}
      <main className="admin-main">
        <header className="admin-header">
          <div>
            <h1>{activePage}</h1>
            <p>Welcome to the CTU FindIT Administration Panel.</p>
          </div>

          <div className="admin-profile">
            <button
              type="button"
              className="admin-theme-toggle"
              onClick={onToggleDarkMode}
              title={darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <ThemeIcon darkMode={darkMode} />
              {darkMode ? "Light" : "Dark"}
            </button>
            <span>{adminName}</span>
            <div className="admin-avatar">
              {adminName.charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        {/* DASHBOARD */}
        {activePage === "Dashboard" && (
          <>
            <section className="admin-stats">
              <div className="admin-card">
                <h3>Total Users</h3>
                <h1>{loading ? "..." : stats.totalUsers}</h1>
                <p>Registered users</p>
              </div>

              <div className="admin-card">
                <h3>Lost Items</h3>
                <h1>{loading ? "..." : stats.lostItems}</h1>
                <p>Reported lost items</p>
              </div>

              <div className="admin-card">
                <h3>Found Items</h3>
                <h1>{loading ? "..." : stats.foundItems}</h1>
                <p>Reported found items</p>
              </div>

              <div className="admin-card">
                <h3>Returned Items</h3>
                <h1>{loading ? "..." : stats.returnedItems}</h1>
                <p>Successfully returned</p>
              </div>

              <div className="admin-card">
                <h3>Pending Claims</h3>
                <h1>{loading ? "..." : stats.pendingClaims}</h1>
                <p>Claims waiting for approval</p>
              </div>

              <div className="admin-card">
                <h3>Approved Claims</h3>
                <h1>{loading ? "..." : stats.approvedClaims}</h1>
                <p>Successfully approved claims</p>
              </div>
            </section>

            {/* DASHBOARD ANALYTICS */}
            <section className="admin-analytics">
              {/* DAILY LOST ITEMS GRAPH */}
              <div className="admin-content-card">
                <h2>Daily Lost Item Reports</h2>
                <p>Number of lost items reported in the last 7 days.</p>

                {loading ? (
                  <p>Loading graph...</p>
                ) : (
                  <div className="admin-chart">
                    <svg viewBox="0 0 600 230" width="100%">
                      {(() => {
                        const maxCount = Math.max(
                          0,
                          ...dailyLostReports.map((item) => item.count),
                        );

                        // Round the Y-axis maximum up to a multiple of 4.
                        const yAxisMax = Math.max(
                          4,
                          Math.ceil(maxCount / 4) * 4,
                        );

                        const chartHeight = 160;
                        const chartWidth = 520;

                        const getY = (count: number) =>
                          180 - (count / yAxisMax) * chartHeight;

                        const points = dailyLostReports
                          .map((item, index) => {
                            const x = 45 + index * (chartWidth / 6);
                            const y = getY(item.count);

                            return `${x},${y}`;
                          })
                          .join(" ");

                        return (
                          <>
                            {/* Y-AXIS GRIDLINES AND LABELS */}
                            {[0, 1, 2, 3, 4].map((index) => {
                              const value = (yAxisMax * (4 - index)) / 4;
                              const y = 20 + index * 40;

                              return (
                                <g key={index}>
                                  <line
                                    x1="45"
                                    y1={y}
                                    x2="565"
                                    y2={y}
                                    stroke="#e2e8f0"
                                    strokeDasharray="4"
                                  />

                                  <text
                                    x="30"
                                    y={y + 4}
                                    textAnchor="end"
                                    fontSize="11"
                                    fill="#64748b"
                                  >
                                    {value}
                                  </text>
                                </g>
                              );
                            })}

                            {/* LINE GRAPH */}
                            <polyline
                              points={points}
                              fill="none"
                              stroke="#3288bb"
                              strokeWidth="3"
                              strokeLinejoin="round"
                              strokeLinecap="round"
                            />

                            {/* DATA POINTS */}
                            {dailyLostReports.map((item, index) => {
                              const x = 45 + index * (chartWidth / 6);
                              const y = getY(item.count);

                              return (
                                <g key={item.label}>
                                  <circle cx={x} cy={y} r="5" fill="#3288bb" />

                                  <text
                                    x={x}
                                    y={y - 12}
                                    textAnchor="middle"
                                    fontSize="11"
                                    fill={darkMode ? "#f1f5f9" : "#173b57"}
                                    fontWeight="bold"
                                  >
                                    {item.count}
                                  </text>

                                  <text
                                    x={x}
                                    y="205"
                                    textAnchor="middle"
                                    fontSize="11"
                                    fill="#64748b"
                                  >
                                    {item.label}
                                  </text>
                                </g>
                              );
                            })}
                          </>
                        );
                      })()}
                    </svg>
                  </div>
                )}
              </div>

              {/* CATEGORY BREAKDOWN GRAPH (LOST / FOUND TOGGLE) */}
              <div className="admin-content-card">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: "10px",
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <h2>
                      {categoryMode === "lost"
                        ? "Lost Items by Category"
                        : "Found Items by Category"}
                    </h2>
                    <p style={{ marginBottom: 0 }}>
                      Distribution across {totalModeReports} {categoryMode} item
                      report{totalModeReports === 1 ? "" : "s"}.
                    </p>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      flexWrap: "wrap",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setCategoryMode("lost")}
                      style={{
                        fontSize: "12px",
                        padding: "6px 10px",
                        borderRadius: "6px",
                        border: "1px solid #cbd5e1",
                        background:
                          categoryMode === "lost" ? "#173b57" : "transparent",
                        color: categoryMode === "lost" ? "#ffffff" : "inherit",
                        cursor: "pointer",
                        fontWeight: 600,
                      }}
                    >
                      Lost
                    </button>

                    <button
                      type="button"
                      onClick={() => setCategoryMode("found")}
                      style={{
                        fontSize: "12px",
                        padding: "6px 10px",
                        borderRadius: "6px",
                        border: "1px solid #cbd5e1",
                        background:
                          categoryMode === "found" ? "#173b57" : "transparent",
                        color: categoryMode === "found" ? "#ffffff" : "inherit",
                        cursor: "pointer",
                        fontWeight: 600,
                      }}
                    >
                      Found
                    </button>
                  </div>
                </div>

                {loading ? (
                  <p style={{ marginTop: "16px" }}>Loading graph...</p>
                ) : (
                  <div
                    className="category-chart"
                    style={{ gap: "16px", marginTop: "20px" }}
                  >
                    {categoryCounts.map((item) => {
                      const maxCount = Math.max(
                        1,
                        categoryCounts[0]?.count ?? 1,
                      );
                      const barWidth =
                        item.count > 0
                          ? Math.max(8, (item.count / maxCount) * 100)
                          : 0;

                      return (
                        <div
                          className="category-item"
                          key={item.category}
                          onClick={() => setActivePage(targetSectionPage)}
                          title={`Click to view ${item.category} in ${targetSectionPage}`}
                          style={{
                            cursor: "pointer",
                            opacity: item.count === 0 ? 0.65 : 1,
                          }}
                        >
                          <div className="category-info">
                            <span>{item.category}</span>
                            <span>
                              <strong>{item.count}</strong>{" "}
                              <small style={{ opacity: 0.75 }}>
                                ({item.share}%)
                              </small>
                            </span>
                          </div>

                          <div className="category-bar-bg">
                            <div
                              className="category-bar"
                              style={{
                                width: `${barWidth}%`,
                                opacity: item.count === 0 ? 0 : 1,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            <section className="admin-content-card">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <h2>Recent Activities</h2>

                <button
                  onClick={fetchDashboardData}
                  disabled={loading}
                  style={secondaryButtonStyle}
                >
                  {loading ? "Loading..." : "Refresh"}
                </button>
              </div>

              {error && <p className="error-message">{error}</p>}

              {loading ? (
                <p>Loading dashboard data...</p>
              ) : recentItems.length === 0 ? (
                <p>No recent activities yet.</p>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      marginTop: "15px",
                    }}
                  >
                    <thead>
                      <tr>
                        <th style={{ textAlign: "left", padding: "12px" }}>
                          Item Name
                        </th>
                        <th style={{ textAlign: "left", padding: "12px" }}>
                          Status
                        </th>
                        <th style={{ textAlign: "left", padding: "12px" }}>
                          Date Reported
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {recentItems.map((item) => (
                        <tr key={item.id}>
                          <td style={{ padding: "12px" }}>{item.item_name}</td>
                          <td style={{ padding: "12px" }}>{item.status}</td>
                          <td style={{ padding: "12px" }}>
                            {new Date(item.created_at).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}

        {/* MANAGE USERS */}
        {activePage === "Manage Users" && (
          <section className="admin-content-card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "15px",
                flexWrap: "wrap",
              }}
            >
              <h2>User Management</h2>

              <button
                onClick={fetchUsers}
                disabled={usersLoading}
                style={secondaryButtonStyle}
              >
                {usersLoading ? "Loading..." : "Refresh Users"}
              </button>
            </div>

            <input
              type="text"
              placeholder="Search name, email, or student ID..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              style={{
                width: "100%",
                padding: "12px",
                margin: "20px 0",
                border: "1px solid #ddd",
                borderRadius: "6px",
                boxSizing: "border-box",
              }}
            />

            {usersError && <p className="error-message">{usersError}</p>}

            {usersLoading ? (
              <p>Loading users...</p>
            ) : (
              <>
                {/* STUDENTS TABLE */}
                <h2>Students ({students.length})</h2>

                <div style={{ overflowX: "auto" }}>
                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      marginBottom: "30px",
                    }}
                  >
                    <thead>
                      <tr>
                        <th style={{ textAlign: "left", padding: "12px" }}>
                          Full Name
                        </th>
                        <th style={{ textAlign: "left", padding: "12px" }}>
                          Email Address
                        </th>
                        <th style={{ textAlign: "left", padding: "12px" }}>
                          Student ID
                        </th>
                        <th style={{ textAlign: "left", padding: "12px" }}>
                          Actions
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {students.length === 0 ? (
                        <tr>
                          <td colSpan={4} style={{ padding: "15px" }}>
                            No students found.
                          </td>
                        </tr>
                      ) : (
                        students.map((user) => (
                          <tr key={user.id}>
                            <td style={{ padding: "12px" }}>
                              {user.full_name || "N/A"}
                            </td>
                            <td style={{ padding: "12px" }}>
                              {user.email || "N/A"}
                            </td>
                            <td style={{ padding: "12px" }}>
                              {user.student_id || "N/A"}
                            </td>
                            <td
                              style={{ padding: "12px", whiteSpace: "nowrap" }}
                            >
                              <button
                                onClick={() => setSelectedUser(user)}
                                style={secondaryButtonStyle}
                              >
                                View Details
                              </button>

                              <button
                                onClick={() => openEditUser(user)}
                                style={{
                                  ...secondaryButtonStyle,
                                  marginLeft: "6px",
                                }}
                              >
                                Edit
                              </button>

                              <button
                                onClick={() => openDeleteUser(user)}
                                style={{
                                  marginLeft: "6px",
                                  color: "white",
                                  background: "#dc2626",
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
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* ADMINISTRATORS TABLE */}
                <h2>Administrators ({administrators.length})</h2>

                <div style={{ overflowX: "auto" }}>
                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                    }}
                  >
                    <thead>
                      <tr>
                        <th style={{ textAlign: "left", padding: "12px" }}>
                          Full Name
                        </th>
                        <th style={{ textAlign: "left", padding: "12px" }}>
                          Email Address
                        </th>
                        <th style={{ textAlign: "left", padding: "12px" }}>
                          Role
                        </th>
                        <th style={{ textAlign: "left", padding: "12px" }}>
                          Actions
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {administrators.length === 0 ? (
                        <tr>
                          <td colSpan={4} style={{ padding: "15px" }}>
                            No administrators found.
                          </td>
                        </tr>
                      ) : (
                        administrators.map((user) => (
                          <tr key={user.id}>
                            <td style={{ padding: "12px" }}>
                              {user.full_name || "N/A"}
                            </td>
                            <td style={{ padding: "12px" }}>
                              {user.email || "N/A"}
                            </td>
                            <td style={{ padding: "12px" }}>{user.role}</td>
                            <td
                              style={{ padding: "12px", whiteSpace: "nowrap" }}
                            >
                              <button
                                onClick={() => setSelectedUser(user)}
                                style={secondaryButtonStyle}
                              >
                                View Details
                              </button>

                              <button
                                onClick={() => openEditUser(user)}
                                style={{
                                  ...secondaryButtonStyle,
                                  marginLeft: "6px",
                                }}
                              >
                                Edit
                              </button>

                              <button
                                onClick={() => openDeleteUser(user)}
                                style={{
                                  marginLeft: "6px",
                                  color: "white",
                                  background: "#dc2626",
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
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        )}

        {/* LOST ITEMS */}
        {activePage === "Lost Items" && <AdminItemsSection kind="lost" />}

        {/* FOUND ITEMS */}
        {activePage === "Found Items" && <AdminItemsSection kind="found" />}

        {/* MANAGE CLAIMS */}
        {activePage === "Manage Claims" && <AdminClaimsSection />}

        {/* FEEDBACK */}
        {activePage === "Feedback" && (
          <section className="admin-content-card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                flexWrap: "wrap",
                marginBottom: "18px",
              }}
            >
              <div>
                <h2>Student Feedback ({filteredFeedback.length})</h2>
                <p>
                  Suggestions, bug reports, and experience ratings submitted by
                  students.
                </p>
              </div>

              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <select
                  value={feedbackFilter}
                  onChange={(e) =>
                    setFeedbackFilter(
                      e.target.value as "all" | "new" | "reviewed",
                    )
                  }
                  style={{ padding: "9px 12px", borderRadius: "6px" }}
                >
                  <option value="all">All Feedback</option>
                  <option value="new">New / Unread</option>
                  <option value="reviewed">Reviewed</option>
                </select>

                <button
                  onClick={fetchFeedback}
                  disabled={feedbackLoading}
                  style={secondaryButtonStyle}
                >
                  {feedbackLoading ? "Loading..." : "Refresh"}
                </button>
              </div>
            </div>

            {feedbackError && <p className="error-message">{feedbackError}</p>}

            {feedbackLoading ? (
              <p>Loading feedback...</p>
            ) : filteredFeedback.length === 0 ? (
              <p>No feedback submissions found.</p>
            ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "14px",
                }}
              >
                {filteredFeedback.map((fb) => (
                  <div
                    key={fb.id}
                    className="feedback-card"
                    style={{
                      padding: "18px",
                      borderRadius: "10px",
                      border: "1px solid #cbd5e1",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: "16px",
                      flexWrap: "wrap",
                    }}
                  >
                    <div style={{ flex: 1, minWidth: "240px" }}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "10px",
                          flexWrap: "wrap",
                          marginBottom: "6px",
                        }}
                      >
                        <strong>{fb.sender_name}</strong>
                        <span style={{ fontSize: "12px", color: "#64748b" }}>
                          ({fb.sender_email})
                        </span>
                        <span
                          style={{
                            padding: "3px 9px",
                            borderRadius: "999px",
                            fontSize: "12px",
                            fontWeight: 600,
                            background: "#e0f2fe",
                            color: "#0369a1",
                          }}
                        >
                          {fb.category}
                        </span>
                        <span
                          style={{
                            padding: "3px 9px",
                            borderRadius: "999px",
                            fontSize: "12px",
                            fontWeight: 600,
                            background:
                              fb.status === "new" ? "#fef3c7" : "#dcfce7",
                            color: fb.status === "new" ? "#92400e" : "#166534",
                          }}
                        >
                          {fb.status === "new" ? "New" : "Reviewed"}
                        </span>
                      </div>

                      <div
                        style={{
                          color: "#f59e0b",
                          fontSize: "14px",
                          marginBottom: "8px",
                        }}
                      >
                        {"★".repeat(fb.rating)}
                        {"☆".repeat(5 - fb.rating)}
                        <span
                          style={{
                            color: "#64748b",
                            fontSize: "12px",
                            marginLeft: "8px",
                          }}
                        >
                          {new Date(fb.created_at).toLocaleString()}
                        </span>
                      </div>

                      <p style={{ margin: 0, lineHeight: 1.5 }}>{fb.message}</p>
                    </div>

                    <div style={{ display: "flex", gap: "8px" }}>
                      <button
                        onClick={() => toggleFeedbackStatus(fb)}
                        style={secondaryButtonStyle}
                      >
                        {fb.status === "new" ? "Mark Reviewed" : "Mark Unread"}
                      </button>

                      <button
                        onClick={() => deleteFeedback(fb.id)}
                        style={{
                          background: "#dc2626",
                          color: "white",
                          border: "none",
                          padding: "8px 12px",
                          borderRadius: "6px",
                          cursor: "pointer",
                          fontWeight: 500,
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* SETTINGS */}
        {activePage === "Settings" && (
          <div
            style={{ display: "flex", flexDirection: "column", gap: "22px" }}
          >
            {settingsMsg && (
              <div
                className="admin-content-card"
                style={{
                  borderLeft: `4px solid ${settingsMsg.type === "success" ? "#16a34a" : "#dc2626"}`,
                  padding: "14px 20px",
                }}
              >
                <strong
                  style={{
                    color:
                      settingsMsg.type === "success" ? "#16a34a" : "#dc2626",
                  }}
                >
                  {settingsMsg.text}
                </strong>
              </div>
            )}

            {/* APPEARANCE / DARK MODE */}
            <section className="admin-content-card">
              <h2>Appearance & Theme</h2>
              <p>
                Switch between Light Mode and Dark Mode across the entire CTU
                FindIT portal.
              </p>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginTop: "16px",
                  padding: "14px 16px",
                  borderRadius: "10px",
                  border: "1px solid #cbd5e1",
                }}
              >
                <div>
                  <strong>Dark Mode</strong>
                  <p style={{ margin: "4px 0 0", fontSize: "13px" }}>
                    Currently using {darkMode ? "Dark Mode" : "Light Mode"}.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onToggleDarkMode}
                  style={{
                    ...secondaryButtonStyle,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                  }}
                >
                  <ThemeIcon darkMode={darkMode} />
                  {darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
                </button>
              </div>
            </section>

            {/* ADMIN PROFILE SETTINGS */}
            <section className="admin-content-card">
              <h2>Admin Account Profile</h2>
              <p>Update your display name shown in the administration panel.</p>

              <form
                onSubmit={handleSaveAdminProfile}
                style={{ maxWidth: "480px", marginTop: "16px" }}
              >
                <label
                  style={{
                    display: "block",
                    marginBottom: "6px",
                    fontWeight: 600,
                  }}
                >
                  Display Name
                </label>
                <input
                  type="text"
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  required
                  style={{
                    width: "100%",
                    padding: "10px",
                    borderRadius: "6px",
                    marginBottom: "14px",
                  }}
                />

                <label
                  style={{
                    display: "block",
                    marginBottom: "6px",
                    fontWeight: 600,
                  }}
                >
                  Email Address
                </label>
                <input
                  type="email"
                  value={adminEmail}
                  disabled
                  style={{
                    width: "100%",
                    padding: "10px",
                    borderRadius: "6px",
                    marginBottom: "16px",
                    opacity: 0.7,
                  }}
                />

                <button
                  type="submit"
                  disabled={settingsSaving}
                  style={secondaryButtonStyle}
                >
                  {settingsSaving ? "Saving..." : "Save Profile"}
                </button>
              </form>
            </section>

            {/* CHANGE PASSWORD */}
            <section className="admin-content-card">
              <h2>Security & Password</h2>
              <p>Change your administrator account password.</p>

              <form
                onSubmit={handleChangeAdminPassword}
                style={{ maxWidth: "480px", marginTop: "16px" }}
              >
                <label
                  style={{
                    display: "block",
                    marginBottom: "6px",
                    fontWeight: 600,
                  }}
                >
                  New Password
                </label>
                <input
                  type="password"
                  placeholder="Minimum 6 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "10px",
                    borderRadius: "6px",
                    marginBottom: "14px",
                  }}
                />

                <label
                  style={{
                    display: "block",
                    marginBottom: "6px",
                    fontWeight: 600,
                  }}
                >
                  Confirm New Password
                </label>
                <input
                  type="password"
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "10px",
                    borderRadius: "6px",
                    marginBottom: "16px",
                  }}
                />

                <button
                  type="submit"
                  disabled={settingsSaving}
                  style={secondaryButtonStyle}
                >
                  {settingsSaving ? "Updating..." : "Update Password"}
                </button>
              </form>
            </section>
          </div>
        )}

        {/* USER DETAILS POPUP */}
        {selectedUser && (
          <div
            onClick={() => setSelectedUser(null)}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0, 0, 0, 0.5)",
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
                background: "#fff",
                padding: "25px",
                borderRadius: "12px",
                width: "100%",
                maxWidth: "450px",
                color: "#333",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <h2>User Details</h2>

                <button onClick={() => setSelectedUser(null)}>Close</button>
              </div>

              <hr />

              <p>
                <strong>Full Name:</strong> {selectedUser.full_name || "N/A"}
              </p>
              <p>
                <strong>Email Address:</strong> {selectedUser.email || "N/A"}
              </p>
              <p>
                <strong>Student ID:</strong> {selectedUser.student_id || "N/A"}
              </p>
              <p>
                <strong>Role:</strong> {selectedUser.role}
              </p>

              <p style={{ wordBreak: "break-all" }}>
                <strong>User ID:</strong> {selectedUser.id}
              </p>
            </div>
          </div>
        )}

        {/* EDIT USER POPUP */}
        {editingUser && (
          <div
            onClick={() => {
              if (!editLoading) setEditingUser(null);
            }}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0, 0, 0, 0.5)",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              padding: "20px",
              zIndex: 1001,
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                background: "#fff",
                padding: "25px",
                borderRadius: "12px",
                width: "100%",
                maxWidth: "450px",
                color: "#333",
              }}
            >
              <h2>Edit User</h2>

              <label>Full Name</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px",
                  margin: "8px 0 15px",
                  boxSizing: "border-box",
                }}
              />

              <label>Email Address</label>
              <input
                type="email"
                value={editingUser.email}
                disabled
                style={{
                  width: "100%",
                  padding: "10px",
                  margin: "8px 0 15px",
                  boxSizing: "border-box",
                }}
              />

              <label>Student ID</label>
              <input
                type="text"
                value={editStudentId}
                onChange={(e) => setEditStudentId(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px",
                  margin: "8px 0 15px",
                  boxSizing: "border-box",
                }}
              />

              {editError && <p className="error-message">{editError}</p>}

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "10px",
                  marginTop: "15px",
                }}
              >
                <button
                  onClick={() => setEditingUser(null)}
                  disabled={editLoading}
                >
                  Cancel
                </button>

                <button
                  onClick={saveUserChanges}
                  disabled={editLoading || !editName.trim()}
                >
                  {editLoading ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* DELETE USER CONFIRMATION */}
        {deletingUser && (
          <div
            onClick={() => {
              if (!deleteLoading) setDeletingUser(null);
            }}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0, 0, 0, 0.5)",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              padding: "20px",
              zIndex: 1002,
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                background: "#fff",
                padding: "25px",
                borderRadius: "12px",
                width: "100%",
                maxWidth: "450px",
                color: "#333",
              }}
            >
              <h2>Delete User</h2>

              <p>Are you sure you want to delete this user?</p>

              <p>
                <strong>Name:</strong> {deletingUser.full_name}
              </p>

              <p>
                <strong>Email:</strong> {deletingUser.email}
              </p>

              <p style={{ color: "#dc2626" }}>
                This action cannot be undone. The user's account will be
                permanently deleted.
              </p>

              {deleteError && <p className="error-message">{deleteError}</p>}

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "10px",
                  marginTop: "20px",
                }}
              >
                <button
                  onClick={() => setDeletingUser(null)}
                  disabled={deleteLoading}
                >
                  Cancel
                </button>

                <button
                  onClick={deleteUser}
                  disabled={deleteLoading}
                  style={{
                    background: "#dc2626",
                    color: "white",
                    border: "none",
                    padding: "10px 15px",
                    borderRadius: "5px",
                    cursor: "pointer",
                  }}
                >
                  {deleteLoading ? "Deleting..." : "Confirm Delete"}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default AdminDashboard;
