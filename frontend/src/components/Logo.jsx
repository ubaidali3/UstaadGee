import React from 'react';
import * as Icons from 'lucide-react';
import { Link } from 'react-router-dom';

export const Logo = ({ light }) => (
  <Link className={`logo ${light ? 'light' : ''}`} to="/" aria-label="UstaadBid home">
    <span className="logo-mark">
      <Icons.Wrench size={18} strokeWidth={2.4} />
    </span>
    <span>
      Ustaad<b>Bid</b>
    </span>
  </Link>
);
