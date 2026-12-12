import { Bell, ChevronDown, LogOut, Menu, ShieldCheck, UserRound, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Avatar } from '../Avatar.jsx';
import { Button } from '../Button.jsx';
import { Logo } from '../Logo.jsx';

export function Header({ user, unread, onLogout }) {
  const [menu, setMenu] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const loc = useLocation();
  const box = useRef(null);
  useEffect(() => {
    const f = () => setScrolled(window.scrollY > 6);
    f();
    window.addEventListener('scroll', f, { passive: true });
    return () => window.removeEventListener('scroll', f);
  }, []);
  useEffect(() => {
    setMenu(false);
    setDrawer(false);
  }, [loc.pathname]);
  useEffect(() => {
    const f = (e) => box.current && !box.current.contains(e.target) && setMenu(false);
    document.addEventListener('mousedown', f);
    return () => document.removeEventListener('mousedown', f);
  }, []);
  const links = !user
    ? [
        ['/technicians', 'Find technicians'],
        ['/jobs', 'Browse jobs'],
      ]
    : user.role === 'admin'
      ? [
          ['/admin', 'Admin'],
          ['/jobs', 'Jobs'],
          ['/technicians', 'Technicians'],
        ]
      : [
          ['/dashboard', 'Dashboard'],
          user.role === 'customer' ? ['/technicians', 'Technicians'] : ['/jobs', 'Find jobs'],
          ['/bookings', 'Bookings'],
          ['/messages', 'Messages'],
          ['/warranties', 'Warranties'],
        ];
  const nav = links.map(([to, label]) => (
    <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'active' : '')}>
      {label}
    </NavLink>
  ));
  return (
    <header className={`topbar ${scrolled ? 'scrolled' : ''}`}>
      <div className="container topbar-in">
        <Logo />
        <nav className="nav-desktop" aria-label="Main">
          {nav}
        </nav>
        <div className="topbar-right">
          {user ? (
            <>
              <Link
                to="/notifications"
                className="icon-btn bell"
                aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
              >
                <Bell size={20} />
                {unread > 0 && <span className="dot">{unread > 9 ? '9+' : unread}</span>}
              </Link>
              <div className="user-menu" ref={box}>
                <button
                  className="user-btn"
                  onClick={() => setMenu((m) => !m)}
                  aria-expanded={menu}
                  aria-haspopup="menu"
                >
                  <Avatar name={user.name} url={user.avatarUrl} size={34} />
                  <span className="user-name">{user.name.split(' ')[0]}</span>
                  <ChevronDown size={16} className={menu ? 'flip' : ''} />
                </button>
                {menu && (
                  <div className="menu" role="menu">
                    <div className="menu-head">
                      <b>{user.name}</b>
                      <span>{user.email}</span>
                    </div>
                    <Link role="menuitem" to="/profile">
                      <UserRound size={17} /> Profile & security
                    </Link>
                    {user.role === 'admin' && (
                      <Link role="menuitem" to="/admin">
                        <ShieldCheck size={17} /> Admin panel
                      </Link>
                    )}
                    <Link role="menuitem" to="/notifications">
                      <Bell size={17} /> Notifications
                    </Link>
                    <button role="menuitem" onClick={onLogout}>
                      <LogOut size={17} /> Sign out
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link className="nav-signin" to="/login">
                Sign in
              </Link>
              <Button as={Link} to="/register" className="btn-sm">
                Get started
              </Button>
            </>
          )}
          <button
            className="icon-btn burger"
            aria-label={drawer ? 'Close menu' : 'Open menu'}
            onClick={() => setDrawer((d) => !d)}
          >
            {drawer ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
      <div className={`drawer ${drawer ? 'open' : ''}`}>
        <nav aria-label="Mobile">
          {nav}
          {user && <NavLink to="/profile">Profile & security</NavLink>}
          {user && (
            <NavLink to="/notifications">Notifications{unread > 0 ? ` (${unread})` : ''}</NavLink>
          )}
          {user ? (
            <button onClick={onLogout}>Sign out</button>
          ) : (
            <NavLink to="/login">Sign in</NavLink>
          )}
        </nav>
      </div>
    </header>
  );
}
