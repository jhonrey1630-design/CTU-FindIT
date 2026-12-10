
import { motion } from 'motion/react'
import './Dashboard.css'

type DashboardProps = {
  onLogout: () => void
  onReportLost: () => void
  onReportFound: () => void
  onBrowseItems: () => void
}

function Dashboard({
  onLogout,
  onReportLost,
  onReportFound,
  onBrowseItems
}: DashboardProps) {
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
          <a href="#overview" className="nav-active">Home</a>
          <a href="#actions">Services</a>
          <a href="#reports">My Reports</a>
          <button className="nav-browse" onClick={onBrowseItems}>
            Browse Items ↗
          </button>
          <button className="logout-btn" onClick={onLogout}>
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
            <span className="hero-tag">
              ✦ CTU Danao Lost and Found Portal
            </span>

            <h1>
              Lost something?
              <br />
              <span>Let's find it.</span>
            </h1>

            <p>
              Your campus lost and found community starts here.
              Report missing belongings, discover found items,
              and help fellow students reconnect with their things.
            </p>

            <div className="hero-buttons">
              <button onClick={onReportLost} className="primary-btn">
                Report Lost Item <span>↗</span>
              </button>

              <button onClick={onBrowseItems} className="secondary-btn">
                Explore Items
              </button>
            </div>

            <div className="hero-note">
              <span className="online-dot"></span>
              Helping CTU students find what matters.
            </div>
          </div>

          <motion.div
            className="hero-visual"
            animate={{ y: [0, -12, 0] }}
            transition={{
              duration: 4,
              repeat: Infinity,
              ease: 'easeInOut'
            }}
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
              <h3>0</h3>
              <p>Lost Items</p>
            </div>
          </div>

          <div className="stat-card">
            <span className="stat-icon green-icon">✓</span>
            <div>
              <h3>0</h3>
              <p>Found Items</p>
            </div>
          </div>

          <div className="stat-card">
            <span className="stat-icon purple-icon">▤</span>
            <div>
              <h3>0</h3>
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
                Tell us what you lost and where you last saw it.
                Someone might have found it!
              </p>
              <button onClick={onReportLost}>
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
                Help a fellow student by reporting an item
                you found around the campus.
              </p>
              <button onClick={onReportFound}>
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
              <p>
                Explore lost and found reports submitted
                by other students.
              </p>
              <button onClick={onBrowseItems}>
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
              className="view-all-btn"
              onClick={onBrowseItems}
            >
              View all items ↗
            </button>
          </div>

          <div className="empty-reports">
            <div className="empty-icon">📋</div>
            <h3>No reports yet</h3>
            <p>
              Your submitted lost and found reports will
              appear here.
            </p>
          </div>
        </motion.section>

        {/* Footer */}
        <footer className="dashboard-footer">
          <p>© 2026 CTU FindIT. Made for the CTU Danao community.</p>
          <span>Lost it? Find it. Return it.</span>
        </footer>

      </main>
    </div>
  )
}

export default Dashboard
