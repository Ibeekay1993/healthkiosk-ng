import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

const NotFound: React.FC = () => {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <p className="font-mono text-sm text-muted-foreground">404</p>
      <h1 className="mt-2 text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
        Page not found
      </h1>
      <p className="mt-2 max-w-sm text-sm text-secondary-foreground">
        The requested route does not exist or has moved.
      </p>
      <Button asChild className="mt-6 h-10">
        <Link to="/">Return home</Link>
      </Button>
    </div>
  );
};

export default NotFound;
