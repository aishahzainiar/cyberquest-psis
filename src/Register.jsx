import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from './lib/supabase'
import LanguageSwitch from './LanguageSwitch'
import './Login.css'

const EMPTY_FORM = { fullName: '', idNumber: '', email: '', password: '', confirm: '' }

function describeError(error) {
  // Supabase hides the cause when the profile trigger fails; a repeated ID is the usual one.
  if (/database error/i.test(error.message)) {
    return 'Could not create your account. Your student or staff ID may already be registered.'
  }
  return error.message
}

export default function Register() {
  const [form, setForm] = useState(EMPTY_FORM)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)

  function setField(e) {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  async function handleRegister(e) {
    e.preventDefault()
    setError('')

    const fullName = form.fullName.trim()
    const idNumber = form.idNumber.trim().toUpperCase()
    if (!fullName || !idNumber) {
      setError('Please enter your name and ID number.')
      return
    }
    if (form.password !== form.confirm) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)
    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: form.email.trim(),
        password: form.password,
        options: { data: { full_name: fullName, user_id_number: idNumber } },
      })
      if (signUpError) throw new Error(describeError(signUpError))
      setResult(data.session ? 'ready' : 'confirm')
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">
      <LanguageSwitch />
      <Link to="/" className="login-back">← Back to Home</Link>

      <div className="login-card">
        <div className="login-mascot">🤖</div>
        <div className="login-brand">CYBER<span>QUEST</span></div>
        <div className="login-tagline">LEARN. PLAY. DEFEND.</div>

        {result ? (
          <div role="status">
            <h1>{result === 'ready' ? 'Welcome, Cyber Hero!' : 'Check your email'}</h1>
            <p className="login-description">
              {result === 'ready'
                ? 'Your account has been created.'
                : 'Open the confirmation link we sent you, then log in. Already registered? Just log in.'}
            </p>
            {result === 'ready'
              ? <Link to="/student" className="login-home">Go to My Dashboard</Link>
              : <Link to="/login" className="login-home">Go to Log In</Link>}
          </div>
        ) : (
          <>
            <h1>Join CYBERQUEST</h1>
            <p className="login-description">Create your account to begin.</p>

            <form onSubmit={handleRegister}>
              <label htmlFor="register-name">Full Name</label>
              <input id="register-name" name="fullName" autoComplete="name" value={form.fullName} onChange={setField} required />

              <label htmlFor="register-id">Student / Staff ID</label>
              <input id="register-id" name="idNumber" value={form.idNumber} onChange={setField} required />

              <label htmlFor="register-email">Email Address</label>
              <input id="register-email" name="email" type="email" autoComplete="email" value={form.email} onChange={setField} required />

              <label htmlFor="register-password">Password (at least 8 characters)</label>
              <input id="register-password" name="password" type="password" autoComplete="new-password" minLength={8} value={form.password} onChange={setField} required />

              <label htmlFor="register-confirm">Confirm Password</label>
              <input id="register-confirm" name="confirm" type="password" autoComplete="new-password" value={form.confirm} onChange={setField} required />

              {error && <div className="login-error" role="alert">{error}</div>}

              <button type="submit" disabled={loading}>
                {loading ? 'Creating account...' : 'CREATE ACCOUNT →'}
              </button>
            </form>

            <div className="login-footer">
              Lecturers: register here, then ask your administrator for lecturer access.
            </div>
            <Link to="/login" className="login-home">Already have an account? Log In</Link>
          </>
        )}
      </div>
    </div>
  )
}
