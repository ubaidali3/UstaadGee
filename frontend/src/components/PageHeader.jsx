import React from 'react';

export function PageHeader({ title, text, action, back }) {
  return (
    <div className="page-head">
      <div>
        {back}
        <h1>{title}</h1>
        {text && <p className="lead">{text}</p>}
      </div>
      {action && <div className="page-head-action">{action}</div>}
    </div>
  );
}
