import { useState } from 'react'
import { Accessibility, ArrowUpRight, Menu, X } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../auth/context.js'

function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { user } = useAuth()

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="brand" to="/" aria-label="AccessAble home">
          <span className="brand-mark" aria-hidden="true">
            <Accessibility size={23} strokeWidth={2.2} />
          </span>
          <span>Access<span className="brand-highlight">Able</span></span>
        </Link>

        <nav className={`desktop-nav${menuOpen ? ' mobile-nav-open' : ''}`} aria-label="Main navigation" id="main-navigation">
          <NavLink to="/" end onClick={() => setMenuOpen(false)}>
            Home
          </NavLink>
          <NavLink to="/explore" onClick={() => setMenuOpen(false)}>Explore</NavLink>
          <NavLink to="/navigation" onClick={() => setMenuOpen(false)}>Navigation</NavLink>
          {user && <NavLink to="/reports" onClick={() => setMenuOpen(false)}>My reports</NavLink>}
          {user?.role === 'admin' && <NavLink to="/admin" onClick={() => setMenuOpen(false)}>Admin</NavLink>}
        </nav>

        <div className="header-actions">
          <Link className="header-link" to={user ? '/dashboard' : '/login'}>
            {user ? 'Dashboard' : 'Sign in'}
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
          <button
            className="mobile-menu"
            type="button"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            aria-controls="main-navigation"
            onClick={() => setMenuOpen((isOpen) => !isOpen)}
          >
            {menuOpen ? <X size={21} aria-hidden="true" /> : <Menu size={23} aria-hidden="true" />}
          </button>
        </div>
      </div>
    </header>
  )
}

export default SiteHeader
