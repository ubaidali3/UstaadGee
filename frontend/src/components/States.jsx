import React from 'react';
import * as Icons from 'lucide-react';
import { Button } from './Button.jsx';
import { Icon } from './Icon.jsx';

export function Skeleton({ rows = 3, grid = false }) {
  return (
    <div className={grid ? 'grid-cards' : 'stack'} aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div className="card skel" key={i}>
          <span className="skel-line w40" />
          <span className="skel-line w80" />
          <span className="skel-line w60" />
        </div>
      ))}
    </div>
  );
}

export function Empty({ icon = 'Inbox', title, text, action }) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon name={icon} size={26} />
      </div>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="empty" role="alert">
      <div className="empty-icon bad">
        <Icons.AlertTriangle size={26} />
      </div>
      <h3>Could not load this</h3>
      <p>{message}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

/** Renders loading / error / empty / content for a useData() result. */
export function Async({
  q,
  empty,
  rows = 3,
  grid,
  children,
  isEmpty = (d) => Array.isArray(d) && d.length === 0,
}) {
  if (q.loading && q.data == null) return <Skeleton rows={rows} grid={grid} />;
  if (q.error && q.data == null) return <ErrorState message={q.error} onRetry={q.reload} />;
  if (q.data == null) return null;
  if (isEmpty(q.data)) return empty;
  return children(q.data);
}
