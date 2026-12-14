  import { useState, useEffect } from 'react'
  import { supabase } from '../lib/supabase'
  import './AdminDashboard.css'
  import AdminItemsSection from '../components/admin/AdminItemsSection'

  type AdminDashboardProps = {
    onLogout: () => void
  }

  type RecentItem = {
    id: string
    item_name: string
    status: string
    created_at: string
  }

  type LostAnalytics = {
    category: string | null
    date_lost_found: string
  }

  type UserProfile = {
    id: string
    full_name: string
    email: string
    student_id: string | null
    role: string
  }

  function AdminDashboard({ onLogout }: AdminDashboardProps) {
    const [activePage, setActivePage] = useState('Dashboard')

    const [users, setUsers] = useState<UserProfile[]>([])
    const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null)
    const [editingUser, setEditingUser] = useState<UserProfile | null>(null)
    const [deletingUser, setDeletingUser] = useState<UserProfile | null>(null)

    const [editName, setEditName] = useState('')
    const [editStudentId, setEditStudentId] = useState('')
    const [editLoading, setEditLoading] = useState(false)
    const [editError, setEditError] = useState('')

    const [deleteLoading, setDeleteLoading] = useState(false)
    const [deleteError, setDeleteError] = useState('')

    const [usersLoading, setUsersLoading] = useState(false)
    const [userSearch, setUserSearch] = useState('')
    const [usersError, setUsersError] = useState('')

    const [loading, setLoading] = useState(true)
    const [stats, setStats] = useState({
      totalUsers: 0,
      lostItems: 0,
      foundItems: 0,
      returnedItems: 0
    })

    const [recentItems, setRecentItems] = useState<RecentItem[]>([])
    const [error, setError] = useState('')

    const menuItems = [
      'Dashboard',
      'Manage Users',
      'Lost Items',
      'Found Items',
      'Manage Claims',
      'Feedback',
      'Settings'
    ]

    const [lostAnalytics, setLostAnalytics] = useState<LostAnalytics[]>([])

    async function fetchDashboardData() {
      setLoading(true)
      setError('')

      try {
        const [
          usersResult,
          lostResult,
          foundResult,
          returnedResult,
          recentResult,
          lostAnalyticsResult
        ] = await Promise.all([
          supabase
            .from('profiles')
            .select('*', { count: 'exact', head: true }),

          supabase
            .from('items')
            .select('*', { count: 'exact', head: true })
            .eq('status', 'lost'),

          supabase
            .from('items')
            .select('*', { count: 'exact', head: true })
            .eq('status', 'found'),

          supabase
            .from('items')
            .select('*', { count: 'exact', head: true })
            .eq('status', 'returned'),

          supabase
            .from('items')
            .select('id, item_name, status, created_at')
            .order('created_at', { ascending: false })
            .limit(5),

          supabase
            .from('items')
            .select('category, date_lost_found')
            .eq('status', 'lost')
        ])

        const results = [
          usersResult,
          lostResult,
          foundResult,
          returnedResult,
          recentResult,
          lostAnalyticsResult
        ]

        const failedResult = results.find(result => result.error)

        if (failedResult?.error) {
          throw failedResult.error
        }

        setStats({
          totalUsers: usersResult.count ?? 0,
          lostItems: lostResult.count ?? 0,
          foundItems: foundResult.count ?? 0,
          returnedItems: returnedResult.count ?? 0
        })

        setRecentItems(recentResult.data ?? [])
        setLostAnalytics(lostAnalyticsResult.data ?? [])

      } catch (err) {
        console.error('Dashboard loading error:', err)

        setError(
          err instanceof Error
            ? err.message
            : 'Failed to load dashboard data.'
        )
      } finally {
        setLoading(false)
      }
    }

    async function fetchUsers() {
      setUsersLoading(true)
      setUsersError('')

      try {
        const [profilesResult, rolesResult] = await Promise.all([
          supabase
            .from('profiles')
            .select('id, full_name, email, student_id')
            .order('full_name', { ascending: true }),

          supabase
            .from('user_roles')
            .select('user_id, role')
        ])

        if (profilesResult.error) throw profilesResult.error
        if (rolesResult.error) throw rolesResult.error

        const roleMap = new Map(
          (rolesResult.data ?? []).map(item => [
            item.user_id,
            item.role
          ])
        )

        const formattedUsers: UserProfile[] = (
          profilesResult.data ?? []
        ).map(user => ({
          ...user,
          role: roleMap.get(user.id) ?? 'student'
        }))

        setUsers(formattedUsers)

      } catch (err) {
        console.error('Users loading error:', err)

        setUsersError(
          err instanceof Error
            ? err.message
            : 'Failed to load users.'
        )
      } finally {
        setUsersLoading(false)
      }
    }

    // SAVE USER CHANGES
    async function saveUserChanges() {
      if (!editingUser) return

      if (!editName.trim()) {
        setEditError('Full name is required.')
        return
      }

      setEditLoading(true)
      setEditError('')

      try {
        const { error } = await supabase
          .from('profiles')
          .update({
            full_name: editName.trim(),
            student_id: editStudentId.trim() || null
          })
          .eq('id', editingUser.id)

        if (error) throw error

        await fetchUsers()

        setEditingUser(null)

        alert('User information updated successfully!')

      } catch (err) {
        console.error('Update user error:', err)

        setEditError(
          err instanceof Error
            ? err.message
            : 'Failed to update user.'
        )
      } finally {
        setEditLoading(false)
      }
    }

    // OPEN EDIT POPUP
    function openEditUser(user: UserProfile) {
      setEditingUser(user)
      setEditName(user.full_name || '')
      setEditStudentId(user.student_id || '')
      setEditError('')
    }

    // DELETE USER
    async function deleteUser() {
      if (!deletingUser) return

      setDeleteLoading(true)
      setDeleteError('')

      try {
        const { data, error } = await supabase.functions.invoke(
          'smooth-task',
          {
            body: {
              userId: deletingUser.id
            }
          }
        )

        if (error) throw error
        if (data?.error) throw new Error(data.error)

        await fetchUsers()
        await fetchDashboardData()

        setDeletingUser(null)

        alert('User account deleted successfully!')

      } catch (err) {
        console.error('Delete user error:', err)

        setDeleteError(
          err instanceof Error
            ? err.message
            : 'Failed to delete user.'
        )
      } finally {
        setDeleteLoading(false)
      }
    }

    // OPEN DELETE POPUP
    function openDeleteUser(user: UserProfile) {
      setDeletingUser(user)
      setDeleteError('')
    }

    useEffect(() => {
    let ignore = false

    if (activePage === 'Dashboard') {
      Promise.resolve().then(async () => {
        if (!ignore) {
          await fetchDashboardData()
        }
      })
    }

    if (activePage === 'Manage Users') {
      Promise.resolve().then(async () => {
        if (!ignore) {
          await fetchUsers()
        }
      })
    }

    return () => {
      ignore = true
    }
  }, [activePage])

    const filteredUsers = users.filter(user => {
      const search = userSearch.toLowerCase()

      return (
        user.full_name?.toLowerCase().includes(search) ||
        user.email?.toLowerCase().includes(search) ||
        user.student_id?.toLowerCase().includes(search)
      )
    })

    const students = filteredUsers.filter(
      user => user.role === 'student'
    )

    const administrators = filteredUsers.filter(
      user => user.role === 'admin'
    )

    // DAILY LOST ITEM REPORTS - LAST 7 DAYS
    const dailyLostReports = Array.from({ length: 7 }, (_, index) => {
    const date = new Date()
    date.setHours(0, 0, 0, 0)
    date.setDate(date.getDate() - (6 - index))

    const dateKey = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0')
    ].join('-')

    const count = lostAnalytics.filter(item => {
      const reportedDate = new Date(item.date_lost_found)

      const reportedKey = [
        reportedDate.getFullYear(),
        String(reportedDate.getMonth() + 1).padStart(2, '0'),
        String(reportedDate.getDate()).padStart(2, '0')
      ].join('-')

      return reportedKey === dateKey
    }).length

    return {
      date,
      label: date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric'
      }),
      count
    }
    })

    // POPULAR LOST ITEM CATEGORIES
    const categoryCounts = Object.entries(
      lostAnalytics.reduce((counts, item) => {
        const category = item.category?.trim() || 'Uncategorized'

        counts[category] = (counts[category] || 0) + 1

        return counts
      }, {} as Record<string, number>)
    )
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)

    return (
      <div className="admin-container">

        {/* SIDEBAR */}
        <aside className="admin-sidebar">
          <h2>CTU FindIT</h2>
          <p className="admin-label">ADMIN PANEL</p>

          <nav>
            {menuItems.map(item => (
              <button
                key={item}
                className={activePage === item ? 'active' : ''}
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
              <span>Administrator</span>
              <div className="admin-avatar">A</div>
            </div>
          </header>

          {/* DASHBOARD */}
          {activePage === 'Dashboard' && (
            <>
              <section className="admin-stats">

                <div className="admin-card">
                  <h3>Total Users</h3>
                  <h1>{loading ? '...' : stats.totalUsers}</h1>
                  <p>Registered users</p>
                </div>

                <div className="admin-card">
                  <h3>Lost Items</h3>
                  <h1>{loading ? '...' : stats.lostItems}</h1>
                  <p>Reported lost items</p>
                </div>

                <div className="admin-card">
                  <h3>Found Items</h3>
                  <h1>{loading ? '...' : stats.foundItems}</h1>
                  <p>Reported found items</p>
                </div>

                <div className="admin-card">
                  <h3>Returned Items</h3>
                  <h1>{loading ? '...' : stats.returnedItems}</h1>
                  <p>Successfully returned</p>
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
                            1,
                            ...dailyLostReports.map(item => item.count + (item.count * .60))
                          )

                          const chartHeight = 160
                          const chartWidth = 520
                          const points = dailyLostReports.map((item, index) => {
                            const x = 45 + index * (chartWidth / 6)
                            const y = 180 - (item.count / maxCount) * chartHeight

                            return `${x},${y}`
                          }).join(' ')

                          return (
                            <>
                              {[0, 1, 2, 3, 4].map(index => {
                                const value = Math.ceil(maxCount * (4 - index) / 4)
                                const y = 20 + index * 40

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
                                )
                              })}

                              <polyline
                                points={points}
                                fill="none"
                                stroke="#3288bb"
                                strokeWidth="3"
                                strokeLinejoin="round"
                                strokeLinecap="round"
                              />

                              {dailyLostReports.map((item, index) => {
                                const x = 45 + index * (chartWidth / 6)
                                const y = 180 - (item.count / maxCount) * chartHeight

                                return (
                                  <g key={item.label}>
                                    <circle
                                      cx={x}
                                      cy={y}
                                      r="5"
                                      fill="#3288bb"
                                    />

                                    <text
                                      x={x}
                                      y={y - 12}
                                      textAnchor="middle"
                                      fontSize="11"
                                      fill="#173b57"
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
                                )
                              })}
                            </>
                          )
                        })()}

                      </svg>

                    </div>
                  )}

                </div>


                {/* POPULAR CATEGORIES GRAPH */}
                <div className="admin-content-card">

                  <h2>Popular Lost Item Categories</h2>
                  <p>Most frequently reported lost item categories.</p>

                  {loading ? (
                    <p>Loading graph...</p>
                  ) : categoryCounts.length === 0 ? (
                    <p>No lost item categories available yet.</p>
                  ) : (
                    <div className="category-chart">

                      {categoryCounts.map(item => {
                        const maxCount = categoryCounts[0].count

                        const percentage = (item.count / maxCount) * 100

                        return (
                          <div className="category-item" key={item.category}>

                            <div className="category-info">
                              <span>{item.category}</span>
                              <strong>{item.count}</strong>
                            </div>

                            <div className="category-bar-bg">
                              <div
                                className="category-bar"
                                style={{ width: `${percentage}%` }}
                              />
                            </div>

                          </div>
                        )
                      })}

                    </div>
                  )}

                </div>

              </section>

              <section className="admin-content-card">
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}>
                  <h2>Recent Activities</h2>

                  <button
                    onClick={fetchDashboardData}
                    disabled={loading}
                  >
                    {loading ? 'Loading...' : 'Refresh'}
                  </button>
                </div>

                {error && (
                  <p className="error-message">{error}</p>
                )}

                {loading ? (
                  <p>Loading dashboard data...</p>
                ) : recentItems.length === 0 ? (
                  <p>No recent activities yet.</p>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{
                      width: '100%',
                      borderCollapse: 'collapse',
                      marginTop: '15px'
                    }}>
                      <thead>
                        <tr>
                          <th style={{ textAlign: 'left', padding: '12px' }}>
                            Item Name
                          </th>
                          <th style={{ textAlign: 'left', padding: '12px' }}>
                            Status
                          </th>
                          <th style={{ textAlign: 'left', padding: '12px' }}>
                            Date Reported
                          </th>
                        </tr>
                      </thead>

                      <tbody>
                        {recentItems.map(item => (
                          <tr key={item.id}>
                            <td style={{ padding: '12px' }}>
                              {item.item_name}
                            </td>
                            <td style={{ padding: '12px' }}>
                              {item.status}
                            </td>
                            <td style={{ padding: '12px' }}>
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
          {activePage === 'Manage Users' && (
            <section className="admin-content-card">

              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '15px',
                flexWrap: 'wrap'
              }}>
                <h2>User Management</h2>

                <button
                  onClick={fetchUsers}
                  disabled={usersLoading}
                >
                  {usersLoading ? 'Loading...' : 'Refresh Users'}
                </button>
              </div>

              <input
                type="text"
                placeholder="Search name, email, or student ID..."
                value={userSearch}
                onChange={e => setUserSearch(e.target.value)}
                style={{
                  width: '100%',
                  padding: '12px',
                  margin: '20px 0',
                  border: '1px solid #ddd',
                  borderRadius: '6px',
                  boxSizing: 'border-box'
                }}
              />

              {usersError && (
                <p className="error-message">{usersError}</p>
              )}

              {usersLoading ? (
                <p>Loading users...</p>
              ) : (
                <>
                  {/* STUDENTS TABLE */}
                  <h2>Students ({students.length})</h2>

                  <div style={{ overflowX: 'auto' }}>
                    <table style={{
                      width: '100%',
                      borderCollapse: 'collapse',
                      marginBottom: '30px'
                    }}>
                      <thead>
                        <tr>
                          <th style={{ textAlign: 'left', padding: '12px' }}>
                            Full Name
                          </th>
                          <th style={{ textAlign: 'left', padding: '12px' }}>
                            Email Address
                          </th>
                          <th style={{ textAlign: 'left', padding: '12px' }}>
                            Student ID
                          </th>
                          <th style={{ textAlign: 'left', padding: '12px' }}>
                            Actions
                          </th>
                        </tr>
                      </thead>

                      <tbody>
                        {students.length === 0 ? (
                          <tr>
                            <td colSpan={4} style={{ padding: '15px' }}>
                              No students found.
                            </td>
                          </tr>
                        ) : (
                          students.map(user => (
                            <tr key={user.id}>
                              <td style={{ padding: '12px' }}>
                                {user.full_name || 'N/A'}
                              </td>
                              <td style={{ padding: '12px' }}>
                                {user.email || 'N/A'}
                              </td>
                              <td style={{ padding: '12px' }}>
                                {user.student_id || 'N/A'}
                              </td>
                              <td style={{ padding: '12px' }}>
                                <button onClick={() => setSelectedUser(user)}>
                                  View Details
                                </button>

                                <button
                                  onClick={() => openEditUser(user)}
                                  style={{ marginLeft: '5px' }}
                                >
                                  Edit
                                </button>

                                <button
                                  onClick={() => openDeleteUser(user)}
                                  style={{
                                    marginLeft: '5px',
                                    color: 'white',
                                    background: '#dc2626',
                                    border: 'none',
                                    padding: '8px 12px',
                                    borderRadius: '5px',
                                    cursor: 'pointer'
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

                  <div style={{ overflowX: 'auto' }}>
                    <table style={{
                      width: '100%',
                      borderCollapse: 'collapse'
                    }}>
                      <thead>
                        <tr>
                          <th style={{ textAlign: 'left', padding: '12px' }}>
                            Full Name
                          </th>
                          <th style={{ textAlign: 'left', padding: '12px' }}>
                            Email Address
                          </th>
                          <th style={{ textAlign: 'left', padding: '12px' }}>
                            Role
                          </th>
                          <th style={{ textAlign: 'left', padding: '12px' }}>
                            Actions
                          </th>
                        </tr>
                      </thead>

                      <tbody>
                        {administrators.length === 0 ? (
                          <tr>
                            <td colSpan={4} style={{ padding: '15px' }}>
                              No administrators found.
                            </td>
                          </tr>
                        ) : (
                          administrators.map(user => (
                            <tr key={user.id}>
                              <td style={{ padding: '12px' }}>
                                {user.full_name || 'N/A'}
                              </td>
                              <td style={{ padding: '12px' }}>
                                {user.email || 'N/A'}
                              </td>
                              <td style={{ padding: '12px' }}>
                                {user.role}
                              </td>
                              <td style={{ padding: '12px' }}>
                                <button onClick={() => setSelectedUser(user)}>
                                  View Details
                                </button>

                                <button
                                  onClick={() => openEditUser(user)}
                                  style={{ marginLeft: '5px' }}
                                >
                                  Edit
                                </button>

                                <button
                                  onClick={() => openDeleteUser(user)}
                                  style={{
                                    marginLeft: '5px',
                                    color: 'white',
                                    background: '#dc2626',
                                    border: 'none',
                                    padding: '8px 12px',
                                    borderRadius: '5px',
                                    cursor: 'pointer'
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
          {activePage === 'Lost Items' && <AdminItemsSection kind="lost" />}

          {/* FOUND ITEMS */}
          {activePage === 'Found Items' && <AdminItemsSection kind="found" />}

          {/* USER DETAILS POPUP */}
          {selectedUser && (
            <div
              onClick={() => setSelectedUser(null)}
              style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(0, 0, 0, 0.5)',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                padding: '20px',
                zIndex: 1000
              }}
            >
              <div
                onClick={e => e.stopPropagation()}
                style={{
                  background: '#fff',
                  padding: '25px',
                  borderRadius: '12px',
                  width: '100%',
                  maxWidth: '450px',
                  color: '#333'
                }}
              >
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}>
                  <h2>User Details</h2>

                  <button onClick={() => setSelectedUser(null)}>
                    Close
                  </button>
                </div>

                <hr />

                <p><strong>Full Name:</strong> {selectedUser.full_name || 'N/A'}</p>
                <p><strong>Email Address:</strong> {selectedUser.email || 'N/A'}</p>
                <p><strong>Student ID:</strong> {selectedUser.student_id || 'N/A'}</p>
                <p><strong>Role:</strong> {selectedUser.role}</p>

                <p style={{ wordBreak: 'break-all' }}>
                  <strong>User ID:</strong> {selectedUser.id}
                </p>
              </div>
            </div>
          )}

          {/* EDIT USER POPUP */}
          {editingUser && (
            <div
              onClick={() => {
                if (!editLoading) setEditingUser(null)
              }}
              style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(0, 0, 0, 0.5)',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                padding: '20px',
                zIndex: 1001
              }}
            >
              <div
                onClick={e => e.stopPropagation()}
                style={{
                  background: '#fff',
                  padding: '25px',
                  borderRadius: '12px',
                  width: '100%',
                  maxWidth: '450px',
                  color: '#333'
                }}
              >
                <h2>Edit User</h2>

                <label>Full Name</label>
                <input
                  type="text"
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px',
                    margin: '8px 0 15px',
                    boxSizing: 'border-box'
                  }}
                />

                <label>Email Address</label>
                <input
                  type="email"
                  value={editingUser.email}
                  disabled
                  style={{
                    width: '100%',
                    padding: '10px',
                    margin: '8px 0 15px',
                    boxSizing: 'border-box'
                  }}
                />

                <label>Student ID</label>
                <input
                  type="text"
                  value={editStudentId}
                  onChange={e => setEditStudentId(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px',
                    margin: '8px 0 15px',
                    boxSizing: 'border-box'
                  }}
                />

                {editError && (
                  <p className="error-message">{editError}</p>
                )}

                <div style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: '10px',
                  marginTop: '15px'
                }}>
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
                    {editLoading ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* DELETE USER CONFIRMATION */}
          {deletingUser && (
            <div
              onClick={() => {
                if (!deleteLoading) setDeletingUser(null)
              }}
              style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(0, 0, 0, 0.5)',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                padding: '20px',
                zIndex: 1002
              }}
            >
              <div
                onClick={e => e.stopPropagation()}
                style={{
                  background: '#fff',
                  padding: '25px',
                  borderRadius: '12px',
                  width: '100%',
                  maxWidth: '450px',
                  color: '#333'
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

                <p style={{ color: '#dc2626' }}>
                  This action cannot be undone. The user's account will be permanently deleted.
                </p>

                {deleteError && (
                  <p className="error-message">{deleteError}</p>
                )}

                <div style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: '10px',
                  marginTop: '20px'
                }}>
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
                      background: '#dc2626',
                      color: 'white',
                      border: 'none',
                      padding: '10px 15px',
                      borderRadius: '5px',
                      cursor: 'pointer'
                    }}
                  >
                    {deleteLoading ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* OTHER SECTIONS */}
          {![
            'Dashboard',
            'Manage Users',
            'Lost Items',
            'Found Items'
          ].includes(activePage) && (
            <section className="admin-content-card">
              <h2>{activePage}</h2>
              <p>This section will be developed next.</p>
            </section>
          )}

        </main>
      </div>
    )
  }

  export default AdminDashboard