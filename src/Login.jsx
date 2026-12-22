
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { supabase } from './lib/supabase'
import LanguageSwitch from './LanguageSwitch'
import './Login.css'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleLogin(e) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      // Authenticate user
      const data = await login(email.trim(), password)

      if (!data?.user) {
        throw new Error('Login failed. User not found.')
      }

      // Retrieve user profile
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role, full_name')
        .eq('id', data.user.id)
        .maybeSingle()

      if (profileError) {
        throw new Error(profileError.message)
      }

      if (!profile) {
        throw new Error('User profile not found.')
      }

      // Redirect according to role
      if (profile.role === 'admin') {
        navigate('/admin', { replace: true })
      } else if (profile.role === 'lecturer') {
        navigate('/lecturer', { replace: true })
      } else if (profile.role === 'student') {
        navigate('/student', { replace: true })
      } else {
        throw new Error('Your account role is not recognised.')
      }

    } catch (err) {
      setError(err.message || 'Login failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">
      <LanguageSwitch />
      <Link to="/" className="login-back">
        ← Back to Home
      </Link>

      <div className="login-card">
        <div className="login-mascot">🤖</div>

        <div className="login-brand">
          CYBER<span>QUEST</span>
        </div>

        <div className="login-tagline">
          LEARN. PLAY. DEFEND.
        </div>

        <h1>Welcome back, Cyber Hero!</h1>

        <p className="login-description">
          Your cyber adventure continues here.
        </p>

        <form onSubmit={handleLogin}>
          <label>Email Address</label>
          <input
            type="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <label>Password</label>
          <input
            type="password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          {error && (
            <div className="login-error">
              {error}
            </div>
          )}

          <button type="submit" disabled={loading}>
            {loading ? 'Signing in...' : 'LOG IN →'}
          </button>
        </form>

        <div className="login-footer">
          Need an account? <Link to="/register">Join CYBERQUEST</Link>
        </div>

        <Link to="/" className="login-home">
          Explore CYBERQUEST
        </Link>
      </div>

      <div className="login-bottom">
        Admin · Lecturer · Student
      </div>
    </div>
  )
}
