import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import LanguageSwitch from './LanguageSwitch'
import SideSwitches from './SideSwitches'
import UnreadCount from './UnreadCount'
import './SideMenu.css'

function Brand({ name }) {
  return (
    <Link className="admin-logo" to="/">
      <span>🤖</span>
      <div>CYBER<span>QUEST</span><small>{name}</small></div>
    </Link>
  )
}

// The menu beside every page. On small screens it opens with the menu button.
export default function SideMenu({ name, bottom, unread, children }) {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [shownAt, setShownAt] = useState(pathname)
  if (shownAt !== pathname) { // another page: close the menu
    setShownAt(pathname)
    setOpen(false)
  }

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event) => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open])

  return (
    <>
      <div className="side-topbar">
        <Brand name={name} />
        <LanguageSwitch />
        <button type="button" aria-expanded={open} aria-controls="side-menu" onClick={() => setOpen(!open)}>{open ? '✕ Close' : '☰ Menu'}{!open && unread > 0 && <UnreadCount count={unread} />}</button>
      </div>
      {open && <div className="side-shade" onClick={() => setOpen(false)}></div>}

      <aside
        id="side-menu"
        className={`admin-sidebar ${open ? 'open' : ''}`}
        onClick={(event) => { if (event.target.closest('a')) setOpen(false) }}
      >
        <Brand name={name} />
        <LanguageSwitch />
        {children}
        <div className="sidebar-bottom"><SideSwitches />{bottom}</div>
      </aside>
    </>
  )
}
