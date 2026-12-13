import { AlertTriangle, Printer, ShieldCheck } from 'lucide-react';
import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { COMPANY, LEGAL_DOCS, LEGAL_META, LEGAL_ORDER } from '../../legal/legalContent.js';

// const SHOW_DRAFT_NOTICE = import.meta.env.VITE_LEGAL_DRAFT_NOTICE !== 'false';

export const longDate = (d) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

/** Renders **bold**, [[placeholders]] and {{doc_type}} links inside a string. */
function Inline({ text }) {
  const parts = String(text).split(/(\*\*[^*]+\*\*|\[\[[^\]]+\]\]|\{\{[a-z_]+\}\})/g);
  return parts.map((p, i) => {
    if (p.startsWith('**')) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (p.startsWith('[['))
      return (
        <mark key={i} className="ph" title="Placeholder: to be completed before launch">
          [{p.slice(2, -2)}]
        </mark>
      );
    if (p.startsWith('{{')) {
      const key = p.slice(2, -2);
      if (key === 'support') return <Inline key={i} text={COMPANY.email} />;
      const m = LEGAL_META[key];
      return m ? (
        <Link key={i} to={m.path}>
          {m.short}
        </Link>
      ) : (
        p
      );
    }
    return p;
  });
}

function Block({ b }) {
  if (typeof b === 'string')
    return (
      <p>
        <Inline text={b} />
      </p>
    );
  if (b.list)
    return (
      <ul>
        {b.list.map((x, i) => (
          <li key={i}>
            <Inline text={x} />
          </li>
        ))}
      </ul>
    );
  if (b.callout)
    return (
      <aside className="legal-callout">
        <ShieldCheck size={18} aria-hidden="true" />
        <p>
          <Inline text={b.callout} />
        </p>
      </aside>
    );
  return null;
}

export function DraftNotice() {
  // if (!SHOW_DRAFT_NOTICE) return null;
  return (
    <div className="notice notice-warn legal-draft" role="note">
      <AlertTriangle size={18} aria-hidden="true" />
      <p>
        <b>Draft for legal review.</b> This document has not yet been reviewed by a qualified
        Pakistani lawyer. Items shown <mark className="ph">[like this]</mark> are placeholders that
        must be completed before launch.
      </p>
    </div>
  );
}

export function LegalPage({ type }) {
  const doc = LEGAL_DOCS[type];
  const meta = LEGAL_META[type];
  const sections = doc.sections.map((s, i) => ({ ...s, id: `${slug(s.heading)}`, n: i + 1 }));
  useEffect(() => {
    document.title = `${doc.title} | UstaadBid`;
    return () => {
      document.title = 'UstaadBid';
    };
  }, [doc.title]);
  return (
    <main className="container page legal">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link to="/legal">Legal</Link>
        <span aria-hidden="true">/</span>
        <span>{doc.title}</span>
      </nav>
      <header className="legal-head">
        <h1>{doc.title}</h1>
        <p className="lead">{doc.summary}</p>
        <dl className="legal-meta">
          <div>
            <dt>Version</dt>
            <dd>{meta.version}</dd>
          </div>
          <div>
            <dt>Effective date</dt>
            <dd>{longDate(meta.effectiveDate)}</dd>
          </div>
          <div>
            <dt>Last updated</dt>
            <dd>{longDate(meta.lastUpdated)}</dd>
          </div>
        </dl>
        <button type="button" className="link-btn no-print" onClick={() => window.print()}>
          <Printer size={15} /> Print or save as PDF
        </button>
      </header>
      {/* <DraftNotice /> */}
      <div className="legal-layout">
        <aside className="legal-toc no-print" aria-label="Contents">
          <details open>
            <summary>On this page</summary>
            <ol>
              {sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`}>{s.heading}</a>
                </li>
              ))}
            </ol>
          </details>
        </aside>
        <article className="legal-body card">
          {sections.map((s) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`}>
              <h2 id={`${s.id}-h`}>
                <span className="sec-n">{s.n}.</span> {s.heading}
              </h2>
              {s.body.map((b, i) => (
                <Block key={i} b={b} />
              ))}
            </section>
          ))}
        </article>
      </div>
      <section className="legal-more no-print" aria-label="Other legal documents">
        <h3>Other legal documents</h3>
        <div className="legal-chips">
          {LEGAL_ORDER.filter((t) => t !== type).map((t) => (
            <Link key={t} to={LEGAL_META[t].path}>
              {LEGAL_META[t].short}
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
