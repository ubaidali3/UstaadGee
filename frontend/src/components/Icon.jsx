import React from 'react';
import * as Icons from 'lucide-react';

export const Icon = ({ name, ...p }) => {
  const C = Icons[name] || Icons.Wrench;
  return <C aria-hidden="true" {...p} />;
};
