import { ArrowRight, FileText } from 'lucide-react';
import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { LEGAL_DOCS, LEGAL_META, LEGAL_ORDER } from '../../legal/legalContent.js';
import { DraftNotice, longDate } from './LegalPage.jsx';
import { PageHeader } from '../../ui.jsx';

export function LegalIndex() {
  useEffect(() => {
    document.title = 'Legal | UstaadBid';
    return () => {
      document.title = 'UstaadBid';
    };
  }, []);
  return (
    <main className="container page">
      <PageHeader
        title="Legal"
        text="The terms and policies that apply when you use UstaadBid. You can read all of them without an account."
      />
      <DraftNotice />
      <div className="grid-cards legal-grid">
        {LEGAL_ORDER.map((t) => (
          <Link to={LEGAL_META[t].path} className="card lift legal-card" key={t}>
            <FileText size={22} aria-hidden="true" />
            <h3>{LEGAL_DOCS[t].title}</h3>
            <p className="muted">{LEGAL_DOCS[t].summary}</p>
            <span className="muted small">
              Version {LEGAL_META[t].version} · Updated {longDate(LEGAL_META[t].lastUpdated)}
            </span>
            <span className="legal-card-go">
              Read <ArrowRight size={15} />
            </span>
          </Link>
        ))}
      </div>
    </main>
  );
}
