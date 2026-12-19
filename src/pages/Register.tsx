import { useState } from 'react'
import { supabase } from '../lib/supabase'
import './Register.css'

type RegisterProps = {
  onLogin: () => void
  onBack: () => void
}

function EyeIcon({ open }: { open: boolean }) {
  if (open) {
    return (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.77 21.77 0 0 1 5.06-5.94" />
        <path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-3.17 4.43" />
        <line x1="1" y1="1" x2="23" y2="23" />
      </svg>
    )
  }

  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function getStrengthInfo(pw: string) {
  const checks = {
    minChars: pw.length >= 8,
    upper: /[A-Z]/.test(pw),
    lower: /[a-z]/.test(pw),
    number: /[0-9]/.test(pw),
    symbol: /[^A-Za-z0-9]/.test(pw),
  }

  const score = Object.values(checks).filter(Boolean).length

  if (!pw) {
    return { label: 'Weak', percent: 0, color: '#cbd5e1', checks }
  }
  if (score <= 2) {
    return { label: 'Weak', percent: 35, color: '#ef4444', checks }
  }
  if (score <= 4) {
    return { label: 'Medium', percent: 70, color: '#f59e0b', checks }
  }
  return { label: 'Strong', percent: 100, color: '#16a34a', checks }
}

function Register({ onLogin, onBack }: RegisterProps) {
  const [studentId, setStudentId] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const strength = getStrengthInfo(password)

  async function handleRegister(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    const form = e.currentTarget
    const formData = new FormData(form)

    const fullName = String(formData.get('fullName') || '').trim()
    const cleanStudentId = studentId.trim()
    const email = String(formData.get('email') || '').trim()
    const password = String(formData.get('password') || '')

    if (!cleanStudentId || !/^\d+$/.test(cleanStudentId)) {
      setSuccess('')
      setError('Student ID must contain numbers only.')
      return
    }

    if (!password.trim()) {
      setSuccess('')
      setError('Password cannot be blank or spaces only.')
      return
    }

    if (password !== confirmPassword) {
      setSuccess('')
      setError('Passwords do not match.')
      return
    }

    setError('')
    setSuccess('')

    const { data, error: registerError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          student_id: cleanStudentId,
        },
      },
    })

    if (registerError) {
      setError(registerError.message)
      return
    }

    if (data.user) {
      setSuccess(
        data.session
          ? 'Account created! You can now log in.'
          : 'Account created! Please check your email to confirm your account.'
      )

      setStudentId('')
      setPassword('')
      setConfirmPassword('')
      form.reset()
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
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
            inputMode="numeric"
            pattern="\d*"
            placeholder="Enter your student ID (numbers only)"
            value={studentId}
            onChange={(e) => setStudentId(e.target.value.replace(/\D/g, ''))}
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
          <div className="password-field">
            <input
              type={showPassword ? 'text' : 'password'}
              name="password"
              placeholder="Create a password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              className="toggle-password-btn"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              <EyeIcon open={showPassword} />
            </button>
          </div>

          <div style={{ marginTop: '8px', marginBottom: '12px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '12px',
                marginBottom: '4px',
              }}
            >
              <span>Password Strength</span>
              <strong style={{ color: strength.color }}>{strength.label}</strong>
            </div>

            <div
              style={{
                height: '6px',
                width: '100%',
                backgroundColor: '#e2e8f0',
                borderRadius: '999px',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${strength.percent}%`,
                  backgroundColor: strength.color,
                  transition: 'width 0.2s ease, background-color 0.2s ease',
                }}
              />
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '8px',
                marginTop: '8px',
                fontSize: '12px',
              }}
            >
              <span style={{ color: strength.checks.minChars ? '#16a34a' : '#64748b' }}>
                {strength.checks.minChars ? '✓' : '•'} 8 Chars
              </span>
              <span style={{ color: strength.checks.upper ? '#16a34a' : '#64748b' }}>
                {strength.checks.upper ? '✓' : '•'} A-Z
              </span>
              <span style={{ color: strength.checks.lower ? '#16a34a' : '#64748b' }}>
                {strength.checks.lower ? '✓' : '•'} a-z
              </span>
              <span style={{ color: strength.checks.number ? '#16a34a' : '#64748b' }}>
                {strength.checks.number ? '✓' : '•'} 123
              </span>
              <span style={{ color: strength.checks.symbol ? '#16a34a' : '#64748b' }}>
                {strength.checks.symbol ? '✓' : '•'} @#$
              </span>
            </div>
          </div>

          <label>Confirm Password</label>
          <input
            type={showPassword ? 'text' : 'password'}
            name="confirmPassword"
            placeholder="Confirm your password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />

          {error && <p className="error-message">{error}</p>}
          {success && <p className="success-message">{success}</p>}

          <button type="submit" className="auth-button">
            Create Account
          </button>
        </form>

        <p className="auth-switch">
          Already have an account?{' '}
          <button type="button" onClick={onLogin}>Login</button>
        </p>

        <button type="button" className="back-button" onClick={onBack}>
          Back to Home
        </button>
      </div>
    </div>
  )
}

export default Register