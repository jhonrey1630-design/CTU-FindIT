
import { useState } from 'react'
import './Register.css'

type RegisterProps = {
  onLogin: () => void
  onBack: () => void
}

function Register({ onLogin, onBack }: RegisterProps) {
  const [error, setError] = useState('')

  function handleRegister(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    const formData = new FormData(e.currentTarget)

    const fullName = String(formData.get('fullName')).trim()
    const studentId = String(formData.get('studentId')).trim()
    const email = String(formData.get('email')).trim().toLowerCase()
    const password = String(formData.get('password'))
    const confirmPassword = String(formData.get('confirmPassword'))

    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    const users = JSON.parse(
      localStorage.getItem('ctuFindITUsers') || '[]'
    )

    const existingUser = users.find(
      (user: { email: string }) => user.email === email
    )

    if (existingUser) {
      setError('This email is already registered.')
      return
    }

    users.push({
      fullName,
      studentId,
      email,
      password
    })

    localStorage.setItem('ctuFindITUsers', JSON.stringify(users))

    alert('Account created successfully! You can now log in.')
    onLogin()
  }

  return (
    <div className="register-page">
      <div className="register-card">
        <h1>CTU FindIT</h1>
        <h2>Create an Account</h2>
        <p>Register using your student information.</p>

        <form onSubmit={handleRegister}>
          <label>Full Name</label>
          <input
            type="text"
            name="fullName"
            placeholder="Enter your full name"
            required
          />

          <label>Student ID</label>
          <input
            type="text"
            name="studentId"
            placeholder="Enter your student ID"
            required
          />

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
            placeholder="Create a password"
            required
          />

          <label>Confirm Password</label>
          <input
            type="password"
            name="confirmPassword"
            placeholder="Confirm your password"
            required
          />

          {error && <p className="error-message">{error}</p>}

          <button type="submit" className="register-button">
            Create Account
          </button>
        </form>

        <p className="register-switch">
          Already have an account?{' '}
          <button type="button" onClick={onLogin}>Login</button>
        </p>

        <button className="register-back" onClick={onBack}>
          Back to Home
        </button>
      </div>
    </div>
  )
}

export default Register
