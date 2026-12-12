import React from 'react';
import { Link } from 'react-router-dom';
import { LEGAL_META } from '../../legal/legalContent.js';
import { Logo } from '../Logo.jsx';

export function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-in">
        <div>
          <Logo light />
          <p>
            Pakistan's marketplace for home repairs. Post a job, compare offers, pay cash when it's
            fixed.
          </p>
        </div>
        <div>
          <h4>Customers</h4>
          <Link to="/requests/new">Post a repair</Link>
          <Link to="/technicians">Find technicians</Link>
          <Link to="/warranties">Warranties</Link>
        </div>
        <div>
          <h4>Technicians</h4>
          <Link to="/register">Join as a technician</Link>
          <Link to="/jobs">Browse open jobs</Link>
        </div>
        <nav aria-label="Legal">
          <h4>Legal</h4>
          {Object.values(LEGAL_META).map((m) => (
            <Link key={m.path} to={m.path}>
              {m.short}
            </Link>
          ))}
        </nav>
      </div>
      <div className="container footer-base">
        © {new Date().getFullYear()} UstadGee.com. Cash on service, nothing paid in advance.
      </div>
    </footer>
  );
}
