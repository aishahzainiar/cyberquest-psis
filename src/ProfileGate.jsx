import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { useAuth } from './context/AuthContext'
import AboutMe from './AboutMe'
import './ManageClasses.css'
import './Profile.css'

// A window over every page until the user has filled in gender and age.
// gender is null when it is empty, and missing when user_profile.sql has not added it yet: then nobody is asked.
export default function ProfileGate() {
  const { user, profile } = useAuth()
  const { pathname } = useLocation()
  const asked = user && profile?.id === user.id && profile.gender !== undefined && (!profile.gender || !profile.age)
  if (!asked || ['/login', '/register'].includes(pathname)) return null
  return <Questions key={user.id} />
}

function Questions() {
  const { user, profile, refreshProfile, logout } = useAuth()
  const [about, setAbout] = useState({ gender: profile.gender ?? '', age: profile.age ?? '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const box = useRef(null)

  useEffect(() => {
    if (!box.current.open) box.current.showModal()
  }, [])

  async function handleSave(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    const { error: saveError } = await supabase.rpc('save_my_details', { p_gender: about.gender, p_age: Number(about.age) })
    if (saveError) setError(saveError.message)
    else await refreshProfile()
    setBusy(false)
  }

  // The Esc key must not close it.
  return (
    <dialog className="profile-gate" ref={box} aria-labelledby="gate-title" onCancel={(e) => e.preventDefault()} onClose={() => box.current?.showModal()}>
      <form className="class-form" onSubmit={handleSave}>
        <div className="gate-picture" aria-hidden="true">🤖</div>
        <h2 id="gate-title">Complete your profile first</h2>
        <p>Welcome, <strong translate="no">{profile.full_name}</strong>! Tell us a little about you before you start.</p>
        <p className="class-hint" translate="no">{[profile.user_id_number, user.email].filter(Boolean).join(' · ')}</p>
        <AboutMe value={about} onChange={setAbout} />
        <p className="class-hint">{profile.role === 'student'
          ? 'Your lecturers and the administrator can see your email, gender, age and the times of your activities in the class reports. Your classmates cannot see them.'
          : 'Only the administrator can see your gender and age.'} You can change them later in My Profile.</p>
        {error && <div className="class-message error" role="alert">{error}</div>}
        <div className="class-actions">
          <button className="class-btn primary" type="submit" disabled={busy}>{busy ? 'Saving...' : 'Save and Start'}</button>
          <button className="class-btn" type="button" onClick={() => logout().catch((e) => setError(e.message))}>Log Out</button>
        </div>
      </form>
    </dialog>
  )
}
