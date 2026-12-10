
import { useState } from 'react'
import './Login.css'

type LoginProps = {
  onBack: () => void
  onRegister: () => void
  onLogin: () => void
}

function Login({ onBack, onRegister, onLogin }: LoginProps) {
  const [error, setError] = useState('')

  function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    const formData = new FormData(e.currentTarget)

    const email = String(formData.get('email')).trim().toLowerCase()
    const password = String(formData.get('password'))

    const users = JSON.parse(
      localStorage.getItem('ctuFindITUsers') || '[]'
    )

    const account = users.find(
      (user: { email: string; password: string }) =>
        user.email === email && user.password === password
    )

    if (!account) {
      setError('Invalid email or password. Please register first.')
      return
    }

    setError('')
    onLogin()
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>CTU FindIT</h1>
        <h2>Welcome Back!</h2>
        <p>Login to your student account.</p>

        <form onSubmit={handleLogin}>
          <label>Email Address</label>
          <input
            type="email"
            name="email"
            placeholder="Enter your email"
            required
          />

          <label>Password</label>
          <input
            type="password"
            name="password"
            placeholder="Enter your password"
            required
          />

          {error && <p className="error-message">{error}</p>}

          <button type="submit" className="auth-button">
            Login
          </button>
        </form>

        <p className="auth-switch">
          Don't have an account?{' '}
          <button type="button" onClick={onRegister}>Register</button>
        </p>

        <button className="back-button" onClick={onBack}>
          Back to Home
        </button>
      </div>
    </div>
  )
}

export default Login
