import React from 'react';
import { BadgeCheck, MapPin } from 'lucide-react';
import { Icon } from '../../ui.jsx';

export function BidBoard() {
  const bids = [
    ['Hamza Electric', 'Rs 1,800', '1 hr', '30 days'],
    ['Usman Ali', 'Rs 1,500', '1.5 hrs', '45 days'],
    ['Tariq & Sons', 'Rs 2,200', '1 hr', '90 days'],
  ];
  return (
    <div className="board" aria-label="Example of bids arriving on a repair request">
      <div className="board-job">
        <span className="chip">
          <Icon name="Fan" size={15} /> Fan Repair
        </span>
        <h3>Ceiling fan hums but won't spin</h3>
        <p>
          <MapPin size={15} /> Gulberg, Lahore
        </p>
      </div>
      <div className="board-bids">
        {bids.map(([n, p, h, w], i) => (
          <div className={`bid-row bid-row-${i + 1}`} key={n}>
            <span
              className="avatar avatar-fallback"
              style={{ width: 38, height: 38, fontSize: 14 }}
            >
              {n[0]}
            </span>
            <div>
              <b>{n}</b>
              <small>
                {h} · {w} warranty
              </small>
            </div>
            <strong>{p}</strong>
          </div>
        ))}
      </div>
      <div className="board-foot">
        <BadgeCheck size={16} /> Lowest offer picked. Cash on completion.
      </div>
    </div>
  );
}
