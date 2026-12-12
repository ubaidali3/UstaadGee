import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from './Button.jsx';
import { Empty } from './States.jsx';

export function Gate({ text = 'Sign in to continue.' }) {
  return (
    <Empty
      icon="Lock"
      title="Sign in required"
      text={text}
      action={
        <Button as={Link} to="/login">
          Sign in
        </Button>
      }
    />
  );
}
