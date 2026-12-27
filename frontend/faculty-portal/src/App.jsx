import React from 'react';
import { RouterProvider } from 'react-router-dom';
import { ErrorBoundary } from '@ulms/shared-ui';
import { router } from './routes';

export default function App() {
  return (
    <ErrorBoundary portalName="Faculty Portal">
      <RouterProvider router={router} />
    </ErrorBoundary>
  );
}
