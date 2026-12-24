import { useState } from 'react'
import { supabase } from './lib/supabase'
import { useAuth } from './context/AuthContext'
import { topicCards } from './topicCards'
import Avatar from './Avatar'
import AboutMe from './AboutMe'
import ProfileTabs from './ProfileTabs'
import SurveyChoice from './SurveyChoice'
import './ManageClasses.css'

const ICONS = [
  ...topicCards.map(({ hero }) => [hero.picture, hero.name]),
  ['🤖', 'Byte the robot'], ['👾', 'Alien monster'], ['👽', 'Alien'], ['👻', 'Ghost'], ['🐲', 'Dragon'],
  ['🦄', 'Unicorn'], ['🦊', 'Fox'], ['🐱', 'Cat'], ['🐯', 'Tiger'], ['🐼', 'Panda'],
  ['🐨', 'Koala'], ['🐰', 'Rabbit'], ['🐸', 'Frog'], ['🐧', 'Penguin'], ['🦉', 'Owl'],
]
const COLORS = ['purple', 'pink', 'cyan', 'mint', 'yellow']
const NO_PASSWORDS = { current: '', next: '', confirm: '' }

export default function Profile() {
  const { profile } = useAuth()
  return (
    <>
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">MY ACCOUNT</span>
          <h1>My Profile</h1>
          <p>Your details, your username, your hero icon and your colour.</p>
        </div>
      </header>
      <ProfileTabs />
      <ProfileForm />
      <PasswordForm />
      {profile.role === 'student' && <SurveyChoice />}
    </>
  )
}

function Message({ message }) {
  if (!message) return null
  return (
    <div className={`class-message ${message.type}`} role={message.type === 'error' ? 'alert' : 'status'}>
      {message.text}
    </div>
  )
}

function ProfileForm() {
  const { user, profile, refreshProfile } = useAuth()
  const [username, setUsername] = useState(profile.username ?? '')
  const [picture, setPicture] = useState(profile.avatar ?? '🤖')
  const [color, setColor] = useState(profile.avatar_color ?? 'purple')
  const [about, setAbout] = useState({ gender: profile.gender ?? '', age: profile.age ?? '' })
  const [message, setMessage] = useState(null)
  const [busy, setBusy] = useState(false)
  const details = profile.gender !== undefined // false until user_profile.sql has added them

  async function handleSave(e) {
    e.preventDefault()
    setMessage(null)
    setBusy(true)
    const saved = details ? await supabase.rpc('save_my_details', { p_gender: about.gender, p_age: Number(about.age) }) : {}
    const { error } = saved.error ? saved : await supabase.rpc('update_my_profile', {
      p_username: username.trim(), p_avatar: picture, p_avatar_color: color,
    })
    if (error) {
      setMessage({
        type: 'error',
        text: error.code === 'PGRST202'
          ? 'Profiles are not ready yet. Run supabase/user_profile.sql in Supabase first.'
          : error.message,
      })
    } else {
      await refreshProfile()
      setMessage({ type: 'success', text: 'Profile saved.' })
    }
    setBusy(false)
  }

  return (
    <form className="class-form profile-form" onSubmit={handleSave}>
      <div className="profile-preview">
        <Avatar picture={picture} color={color} size={96} outfit={profile.outfit} />
        <div>
          <h2>{username.trim() || profile.full_name}</h2>
          <p>{profile.full_name}{profile.user_id_number && ` · ${profile.user_id_number}`}</p>
          <p>{user.email}</p>
        </div>
      </div>

      {details && <AboutMe value={about} onChange={setAbout} />}
      <label htmlFor="profile-username">Username</label>
      <input
        id="profile-username"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        pattern="[A-Za-z0-9_.]{3,20}"
        title="3 to 20 letters, numbers, dots or underscores"
        maxLength={20}
        autoComplete="off"
        placeholder="e.g. cyber_ninja"
      />
      <p className="class-hint">3 to 20 letters, numbers, dots or underscores. Leave it empty to use your full name.{profile.role === 'student' && ' Your classmates see your username and icon on the leaderboard, but never your full name.'}</p>

      <fieldset className="profile-choices">
        <legend>Profile Icon</legend>
        {ICONS.map(([icon, name]) => (
          <label key={icon} title={name}>
            <input type="radio" name="icon" checked={picture === icon} onChange={() => setPicture(icon)} aria-label={name} />
            <Avatar picture={icon} color={color} size={58} />
          </label>
        ))}
      </fieldset>

      <fieldset className="profile-choices">
        <legend>Icon Colour</legend>
        {COLORS.map((name) => (
          <label key={name} title={name}>
            <input type="radio" name="color" checked={color === name} onChange={() => setColor(name)} aria-label={name} />
            <span className={`avatar ${name}`}></span>
          </label>
        ))}
      </fieldset>

      <p className="profile-note">Is your full name or ID wrong? Ask your administrator to correct it.</p>
      <Message message={message} />
      <button className="class-btn primary" type="submit" disabled={busy}>{busy ? 'Saving...' : 'Save Profile'}</button>
    </form>
  )
}

function PasswordForm() {
  const { user, login } = useAuth()
  const [form, setForm] = useState(NO_PASSWORDS)
  const [message, setMessage] = useState(null)
  const [busy, setBusy] = useState(false)

  function setField(e) {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  async function changePassword() {
    if (form.next !== form.confirm) throw new Error('New passwords do not match.')
    // Logging in again proves that this is the owner, not someone at an unlocked computer.
    try {
      await login(user.email, form.current)
    } catch (error) {
      throw error.code === 'invalid_credentials' ? new Error('Your current password is wrong.') : error
    }
    const { error } = await supabase.auth.updateUser({ password: form.next })
    if (error) throw error
  }

  async function handleSave(e) {
    e.preventDefault()
    setMessage(null)
    setBusy(true)
    try {
      await changePassword()
      setForm(NO_PASSWORDS)
      setMessage({ type: 'success', text: 'Password changed.' })
    } catch (error) {
      setMessage({ type: 'error', text: error.message })
    }
    setBusy(false)
  }

  return (
    <form className="class-form profile-form" onSubmit={handleSave}>
      <h2>Change Password</h2>
      <input type="hidden" name="username" autoComplete="username" value={user.email} readOnly />
      <label htmlFor="password-current">Current Password</label>
      <input id="password-current" name="current" type="password" autoComplete="current-password" value={form.current} onChange={setField} required />
      <label htmlFor="password-next">New Password (at least 8 characters)</label>
      <input id="password-next" name="next" type="password" autoComplete="new-password" minLength={8} value={form.next} onChange={setField} required />
      <label htmlFor="password-confirm">Confirm New Password</label>
      <input id="password-confirm" name="confirm" type="password" autoComplete="new-password" value={form.confirm} onChange={setField} required />
      <Message message={message} />
      <button className="class-btn primary" type="submit" disabled={busy}>{busy ? 'Saving...' : 'Change Password'}</button>
    </form>
  )
}
