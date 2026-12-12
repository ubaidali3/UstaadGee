import React from 'react';
import { Link } from 'react-router-dom';
import { LEGAL_META } from '../../legal/legalContent.js';

/** "Terms & Conditions, Customer Agreement and Privacy Policy" as links (open in a new tab so forms keep their state). */
export function DocLinks({ types, newTab = true }) {
  return types.map((t, i) => (
    <React.Fragment key={t}>
      {i > 0 && (i === types.length - 1 ? ' and ' : ', ')}
      <Link
        to={LEGAL_META[t].path}
        {...(newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      >
        {LEGAL_META[t].short}
      </Link>
    </React.Fragment>
  ));
}
