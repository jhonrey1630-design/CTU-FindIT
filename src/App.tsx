import { useState } from 'react'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import FoundItem from './pages/FoundItem'
import BrowseItems from './pages/BrowseItems'
import './App.css'

function App() {
  const [page, setPage] = useState('home')

  if (page === 'login') {
    return (
      <Login
        onBack={() => setPage('home')}
        onRegister={() => setPage('register')}
        onLogin={() => setPage('dashboard')}
      />
    )
  }

  if (page === 'register') {
    return (
      <Register
        onLogin={() => setPage('login')}
        onBack={() => setPage('home')}
      />
    )
  }

  if (page === 'dashboard') {
  return (
    <Dashboard
      onLogout={() => setPage('home')}
      onReportLost={() => setPage('lost-item')}
      onReportFound={() => setPage('found-item')}
      onBrowseItems={() => setPage('browse-items')}
    />
  )
}

  if (page === 'found-item') {
    return (
      <FoundItem onBack={() => setPage('dashboard')} />
    )
  }

  if (page === 'browse-items') {
    return (
      <BrowseItems onBack={() => setPage('dashboard')} />
    )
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

        <button className="login-btn"onClick={() => setPage('login')}>Login</button>
      </nav>

      <section className="hero" id="home">
        <div className="hero-content">
          <span className="tag">CTU Danao Campus</span>

          <h1>
            Lost Something?
            <br />
            <span>Find It Here.</span>
          </h1>

          <p>
            CTU FindIT helps students report lost items and
            find belongings reported by other students.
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
            <p>
              Report belongings you have lost around the campus.
            </p>
          </div>

          <div className="feature-card">
            <h3>Report Found Items</h3>
            <p>
              Help other students by reporting items you have found.
            </p>
          </div>

          <div className="feature-card">
            <h3>Browse Items</h3>
            <p>
              Search and view items reported by other students.
            </p>
          </div>
        </div>
      </section>

      <section className="about" id="about">
        <h2>About CTU FindIT</h2>
        <p>
          CTU FindIT is a lost and found management system
          designed for students of Cebu Technological
          University - Danao Campus.
        </p>
      </section>

      <footer id="contact">
        <p>© 2026 CTU FindIT | CTU Danao Campus</p>
      </footer>
    </div>
  )
}

export default App
