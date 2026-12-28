import { useEffect, useRef, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { useAuth } from './context/AuthContext'
import { lecturerSpace } from './lib/rpc'
import { addClassLinks, setClassLinks } from './lib/classLinks'
import { createAccount, makePassword } from './lib/signUp'
import { GENDER } from './lib/reports'
import { ask } from './lang'
import ClassCheckboxes from './ClassCheckboxes'
import LecturerCode from './LecturerCode'
import './ManageClasses.css'
import './ManageUsers.css'

const FILE = 'supabase/manage_users.sql'

// links: the list of the user, table and column that hold the classes of the role.
const ROLES = {
  student: {
    path: '/admin/students', one: 'Student', many: 'Students', number: 'Student ID',
    about: 'Add students, change their details and put them into classes.',
    lost: 'All progress, scores, XP, badges and survey answers of this student are deleted too.',
    links: ['student_classes', 'student_enrolments', 'student_id'],
  },
  lecturer: {
    path: '/admin/lecturers', one: 'Lecturer', many: 'Lecturers', number: 'Staff ID',
    about: 'Add lecturers, change their details and assign their classes.',
    lost: 'All quizzes, boards and messages of this lecturer are deleted too. The classes and the students stay.',
    links: ['lecturer_classes', 'lecturer_classes', 'lecturer_id'],
  },
  admin: {
    path: '/admin/users/admins', one: 'Admin', many: 'Admins', number: 'Staff ID',
    about: 'Add admins and change their details. An admin can see and change the data of all users.',
    lost: 'All quizzes, boards and messages of this admin are deleted too.',
  },
}

// The page Manage Users, with everybody in one list.
const ALL = {
  path: '/admin/users', one: 'User', many: 'Users', number: 'ID',
  about: 'Add students, lecturers and admins, and change their details.',
}
const TABS = { all: ALL, ...ROLES }

const classIds = (person, role) => (ROLES[role].links ? person[ROLES[role].links[0]] ?? [] : [])

async function fetchData() {
  const [users, classes] = await Promise.all([
    lecturerSpace('admin_users', {}, FILE),
    supabase.from('classes').select('id, class_name, is_active').order('class_name'),
  ])
  return { users: users.data, classes: classes.data, error: users.error || classes.error?.message }
}

async function call(name, values) {
  const { error } = await lecturerSpace(name, values, FILE)
  if (error) throw new Error(error)
}

// Every page has the same parts; key starts a page without the open form and search of the one before.
export default function ManageUsers({ role }) {
  return <Users key={role} role={role} />
}

function Users({ role }) {
  const page = TABS[role]
  const all = role === 'all'
  const { user, refreshProfile } = useAuth()
  const [users, setUsers] = useState(null)
  const [classes, setClasses] = useState([])
  const [panel, setPanel] = useState(null) // { kind: 'details' | 'password' | 'delete', person, ... }
  const [search, setSearch] = useState('')
  const [classFilter, setClassFilter] = useState('all')
  const [ticked, setTicked] = useState([])
  const [enrolClass, setEnrolClass] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [login, setLogin] = useState(null) // { email, password } to give to the user
  const top = useRef(null)

  function showData(result) {
    if (result.error) setError(result.error)
    else {
      setUsers(result.users)
      setClasses(result.classes)
    }
  }

  useEffect(() => {
    let mounted = true
    fetchData().then((result) => {
      if (mounted) showData(result)
    })
    return () => { mounted = false }
  }, [])

  function open(value) {
    setError('')
    setNotice('')
    setLogin(null)
    setPanel(value)
    if (value) top.current.scrollIntoView({ block: 'start' })
  }

  // An action without an answer was cancelled.
  async function run(action) {
    setBusy(true)
    setError('')
    setNotice('')
    setLogin(null)
    try {
      const done = await action()
      if (done) {
        setPanel(null)
        setNotice(done.message)
        setLogin(done.login ?? null)
        showData(await fetchData())
      }
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  function save(form) {
    run(async () => {
      const name = form.full_name.trim()
      const number = form.user_id_number.trim().toUpperCase()
      const email = form.email.trim()
      if (!name || !number) throw new Error('Please enter your name and ID number.')
      if (form.role === 'admin' && panel.person?.role !== 'admin'
        && !ask(`Make "${name}" an admin? They can see and change the data of all users.`)) return null

      let id = panel.person?.id
      if (!id) {
        id = await createAccount({ email, password: form.password, full_name: name, user_id_number: number })
      }
      try {
        await call('admin_save_user', {
          p_id: id, p_full_name: name, p_number: number, p_email: email, p_role: form.role,
          p_gender: form.gender || null, p_age: form.age === '' ? null : Number(form.age),
        })
        const links = ROLES[form.role].links
        if (links) await setClassLinks(links[1], links[2], id, form.class_ids, classes)
      } catch (err) {
        if (panel.person) throw err
        // The account is there by now, so pressing Save again would say that the email is taken.
        setPanel(null)
        showData(await fetchData())
        throw new Error(`The account was made as a student, but not everything was saved. Open Manage Students and press Edit. (${err.message})`, { cause: err })
      }
      if (id === user.id) await refreshProfile()
      return panel.person
        ? { message: `The details of "${name}" are saved.` }
        : { message: `The account of "${name}" is ready.`, login: { email, password: form.password } }
    })
  }

  function resetPassword(password) {
    run(async () => {
      await call('admin_reset_password', { p_id: panel.person.id, p_password: password })
      return {
        message: `"${panel.person.full_name}" has a new password.`,
        login: { email: panel.person.email, password },
      }
    })
  }

  function remove() {
    run(async () => {
      await call('admin_delete_user', { p_id: panel.person.id })
      return { message: `The account of "${panel.person.full_name}" is deleted.` }
    })
  }

  function enrol(e) {
    e.preventDefault()
    run(async () => {
      await addClassLinks('student_enrolments', 'student_id', chosen, [enrolClass])
      setTicked([])
      const name = classes.find((item) => item.id === enrolClass)?.class_name
      return { message: `${chosen.length} student${chosen.length === 1 ? '' : 's'} enrolled in ${name}.` }
    })
  }

  const people = users?.filter((item) => all || item.role === role) ?? []
  const term = search.trim().toLowerCase()
  const visible = people.filter((item) => {
    const ids = classIds(item, item.role)
    const inClass = classFilter === 'all' || (classFilter === 'none' ? ids.length === 0 : ids.includes(classFilter))
    return inClass && `${item.full_name} ${item.user_id_number ?? ''} ${item.email ?? ''}`.toLowerCase().includes(term)
  })
  // Hidden rows never count as ticked, so nobody is enrolled unseen.
  const chosen = visible.filter((item) => ticked.includes(item.id)).map((item) => item.id)
  const allChosen = visible.length > 0 && chosen.length === visible.length
  const student = role === 'student'
  const classNames = (item) => classes.filter(({ id }) => classIds(item, item.role).includes(id)).map(({ class_name }) => class_name).join(', ')

  return (
    <>
      <header className="admin-header" ref={top}>
        <div>
          <span className="admin-eyebrow">PLATFORM MANAGEMENT</span>
          <h1>{`Manage ${page.many}`}</h1>
          <p>{page.about}</p>
        </div>
        {!panel && (
          <button className="class-btn primary" disabled={busy || !users} onClick={() => open({ kind: 'details' })}>{`+ Add ${page.one}`}</button>
        )}
      </header>

      <nav className="user-tabs" aria-label="Users">
        {Object.entries(TABS).map(([id, item]) => (
          <NavLink key={id} className="class-btn" to={item.path} end>
            <span>{id === 'all' ? 'All' : item.many}</span>{users && ` (${users.filter((person) => id === 'all' || person.role === id).length})`}
          </NavLink>
        ))}
      </nav>

      {error && <div className="class-message error" role="alert">{error}</div>}
      {notice && <div className="class-message success" role="status">{notice}</div>}
      {login && (
        <section className="class-form user-login">
          <h2>Give this to the user</h2>
          <p>Email: <strong translate="no">{login.email}</strong></p>
          <p>Password: <strong translate="no">{login.password}</strong></p>
          <p className="class-hint">Copy it now, because it is not shown again. Ask them to change it in My Profile.</p>
        </section>
      )}

      {panel?.kind === 'details' && (
        <DetailsForm person={panel.person} page={role} self={panel.person?.id === user.id} classes={classes} busy={busy} onSave={save} onCancel={() => open(null)} />
      )}
      {panel?.kind === 'password' && (
        <PasswordForm person={panel.person} busy={busy} onSave={resetPassword} onCancel={() => open(null)} />
      )}
      {panel?.kind === 'delete' && (
        <DeleteForm person={panel.person} lost={ROLES[panel.person.role].lost} busy={busy} onDelete={remove} onCancel={() => open(null)} />
      )}

      {role === 'lecturer' && !panel && <LecturerCode />}

      {!users ? !error && <p className="class-empty">Loading...</p> : people.length === 0 ? (
        <p className="class-empty">Nobody is here yet.</p>
      ) : (
        <>
          <div className="class-toolbar">
            <input type="search" placeholder="Search name, ID or email" aria-label="Search name, ID or email" value={search} onChange={(e) => setSearch(e.target.value)} />
            {student && (
              <select aria-label="Filter by class" value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
                <option value="all">All students</option>
                <option value="none">Not enrolled</option>
                {classes.map((item) => <option key={item.id} value={item.id}>{item.class_name}</option>)}
              </select>
            )}
          </div>

          {chosen.length > 0 && !panel && (
            <form className="class-toolbar" onSubmit={enrol}>
              <strong>{chosen.length} selected</strong>
              <select aria-label="Class to enrol in" value={enrolClass} onChange={(e) => setEnrolClass(e.target.value)} required>
                <option value="">Choose a class</option>
                {classes.filter((item) => item.is_active).map((item) => (
                  <option key={item.id} value={item.id}>{item.class_name}</option>
                ))}
              </select>
              <button className="class-btn primary" type="submit" disabled={busy}>Enrol</button>
            </form>
          )}

          {visible.length === 0 ? <p className="class-empty">Nobody matches your search.</p> : (
            <div className="class-table-wrap">
              <table className="class-table user-table">
                <thead>
                  <tr>
                    {student && (
                      <th>
                        <input type="checkbox" aria-label="Select all shown students" checked={allChosen}
                          onChange={() => setTicked(allChosen ? [] : visible.map((item) => item.id))} />
                      </th>
                    )}
                    <th>Name</th>{all && <th>Role</th>}<th>{page.number}</th><th>Gender</th><th>Age</th>{(all || page.links) && <th>Classes</th>}<th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((item) => (
                    <tr key={item.id}>
                      {student && (
                        <td>
                          <input type="checkbox" aria-label={`Select ${item.full_name}`} checked={ticked.includes(item.id)}
                            onChange={() => setTicked(ticked.includes(item.id) ? ticked.filter((id) => id !== item.id) : [...ticked, item.id])} />
                        </td>
                      )}
                      <td translate="no"><strong>{item.full_name}</strong><small>{item.email}</small></td>
                      {all && <td>{ROLES[item.role].one}</td>}
                      <td translate="no">{item.user_id_number || '–'}</td>
                      <td>{GENDER[item.gender] ?? '–'}</td>
                      <td>{item.age ?? '–'}</td>
                      {(all || page.links) && <td>{classNames(item) || { student: 'Not enrolled', lecturer: 'Not assigned', admin: '–' }[item.role]}</td>}
                      <td>
                        <div className="class-actions">
                          <button className="class-btn" disabled={busy} aria-label={`Edit ${item.full_name}`} onClick={() => open({ kind: 'details', person: item })}>Edit</button>
                          {item.id === user.id ? <span className="user-self">This is you</span> : (
                            <>
                              <button className="class-btn" disabled={busy} aria-label={`Reset the password of ${item.full_name}`} onClick={() => open({ kind: 'password', person: item })}>Reset Password</button>
                              <button className="class-btn danger" disabled={busy} aria-label={`Delete ${item.full_name}`} onClick={() => open({ kind: 'delete', person: item })}>Delete</button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  )
}

function Buttons({ busy, label, danger, onCancel }) {
  return (
    <div className="class-actions">
      <button className={`class-btn ${danger ? 'danger' : 'primary'}`} type="submit" disabled={busy}>{busy ? 'Saving...' : label}</button>
      <button className="class-btn" type="button" disabled={busy} onClick={onCancel}>Cancel</button>
    </div>
  )
}

// The details of the Join Now page, with gender, age, role and classes.
function DetailsForm({ person, page, self, classes, busy, onSave, onCancel }) {
  const role = person?.role ?? (page === 'all' ? 'student' : page)
  const [form, setForm] = useState({
    full_name: person?.full_name ?? '', user_id_number: person?.user_id_number ?? '', email: person?.email ?? '',
    password: '', gender: person?.gender ?? '', age: person?.age ?? '', role, class_ids: person ? classIds(person, role) : [],
  })
  const setField = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  return (
    <form className="class-form" onSubmit={(e) => { e.preventDefault(); onSave(form) }}>
      <h2>{`${person ? 'Edit' : 'Add'} ${TABS[page].one}`}</h2>

      <label htmlFor="user-name">Full Name</label>
      <input id="user-name" name="full_name" value={form.full_name} onChange={setField} autoComplete="off" autoFocus required />

      <label htmlFor="user-number">{ROLES[form.role].number}</label>
      <input id="user-number" name="user_id_number" value={form.user_id_number} onChange={setField} autoComplete="off" required />

      <label htmlFor="user-email">Email Address</label>
      <input id="user-email" name="email" type="email" value={form.email} onChange={setField} autoComplete="off" required />
      {person && <p className="class-hint">They log in with this email address.</p>}

      {!person && <NewPassword value={form.password} onChange={(password) => setForm({ ...form, password })} />}

      <label htmlFor="user-gender">Gender</label>
      <select id="user-gender" name="gender" value={form.gender} onChange={setField}>
        <option value="">Ask the user</option>
        {Object.entries(GENDER).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>

      <label htmlFor="user-age">Age</label>
      <input id="user-age" name="age" type="number" inputMode="numeric" min={10} max={100} step={1} value={form.age} onChange={setField} />
      <p className="class-hint">If gender or age is empty, the website asks the user after the login.</p>

      <label htmlFor="user-role">Role</label>
      <select id="user-role" value={form.role} disabled={self}
        onChange={(e) => setForm({ ...form, role: e.target.value, class_ids: person ? classIds(person, e.target.value) : [] })}>
        {Object.entries(ROLES).map(([id, item]) => <option key={id} value={id}>{item.one}</option>)}
      </select>
      {form.role === 'admin' && !self && (
        <p className="class-hint">An admin can see and change the data of all users. Choose only people that you trust.</p>
      )}

      {ROLES[form.role].links && (
        <ClassCheckboxes classes={classes} selected={form.class_ids} onChange={(class_ids) => setForm({ ...form, class_ids })} />
      )}

      <Buttons busy={busy} label="Save" onCancel={onCancel} />
    </form>
  )
}

// The admin has to read it to the user, so it is not hidden.
function NewPassword({ value, onChange, autoFocus }) {
  return (
    <>
      <label htmlFor="user-password">Password (at least 8 characters)</label>
      <div className="user-password">
        <input id="user-password" value={value} onChange={(e) => onChange(e.target.value)} minLength={8} maxLength={72}
          autoComplete="off" autoCapitalize="none" spellCheck={false} autoFocus={autoFocus} required />
        <button className="class-btn" type="button" onClick={() => onChange(makePassword())}>Make one</button>
      </div>
    </>
  )
}

function PasswordForm({ person, busy, onSave, onCancel }) {
  const [password, setPassword] = useState('')
  return (
    <form className="class-form" onSubmit={(e) => { e.preventDefault(); onSave(password) }}>
      <h2>Reset Password</h2>
      <p translate="no"><strong>{person.full_name}</strong> · {person.email}</p>
      <NewPassword value={password} onChange={setPassword} autoFocus />
      <p className="class-hint">The old password stops working, and the user must log in again.</p>
      <Buttons busy={busy} label="Reset Password" onCancel={onCancel} />
    </form>
  )
}

function DeleteForm({ person, lost, busy, onDelete, onCancel }) {
  return (
    <form className="class-form" onSubmit={(e) => { e.preventDefault(); onDelete() }}>
      <h2>Delete this account?</h2>
      <p translate="no"><strong>{person.full_name}</strong> · {person.email}</p>
      <p>{lost}</p>
      <p>This cannot be undone.</p>
      <label htmlFor="user-delete">Type DELETE to confirm</label>
      <input id="user-delete" pattern="\s*[Dd][Ee][Ll][Ee][Tt][Ee]\s*" title="Type DELETE to confirm" autoComplete="off" autoFocus required />
      <Buttons busy={busy} label="Delete" danger onCancel={onCancel} />
    </form>
  )
}
