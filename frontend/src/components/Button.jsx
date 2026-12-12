import React from 'react';
import * as Icons from 'lucide-react';
import { Link } from 'react-router-dom';

export function Button({
  variant = 'primary',
  loading,
  icon,
  children,
  className = '',
  as: As = 'button',
  ...p
}) {
  const cls = `btn btn-${variant} ${className}`;
  if (As === Link)
    return (
      <Link className={cls} {...p}>
        {icon}
        {children}
      </Link>
    );
  return (
    <button className={cls} disabled={loading || p.disabled} {...p}>
      {loading ? <Icons.Loader2 className="spin" size={17} aria-hidden="true" /> : icon}
      {children}
    </button>
  );
}

export const Spinner = ({ label = 'Loading' }) => (
  <div className="center-pad" role="status" aria-label={label}>
    <Icons.Loader2 className="spin" size={28} />
  </div>
);
