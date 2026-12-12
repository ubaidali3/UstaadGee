import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Button } from '../Button.jsx';
import { Empty } from '../States.jsx';

export function RequireAuth({ user, roles, children }) {
  const loc = useLocation();
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname + loc.search }} replace />;
  if (roles && !roles.includes(user.role))
    return (
      <main className="container page">
        <Empty
          icon="Lock"
          title="This page is not available for your account type"
          action={
            <Button as={Link} to="/dashboard">
              Go to dashboard
            </Button>
          }
        />
      </main>
    );
  return children;
}
