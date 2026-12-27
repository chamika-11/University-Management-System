import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';
import { QueryClientProvider } from '@tanstack/react-query';
import { ApiProvider, AuthBootstrap, ToastProvider } from '@ulms/shared-ui';
import '@ulms/shared-ui/styles.css';
import App from './App';
import { store } from './app/store';
import { queryClient } from './app/queryClient';
import { api } from './api/axiosInstance';
import { ADMIN_PORTAL_ROLES } from './routes/roles';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <ApiProvider client={api}>
          <ToastProvider>
            <AuthBootstrap allowedRoles={ADMIN_PORTAL_ROLES}>
              <App />
            </AuthBootstrap>
          </ToastProvider>
        </ApiProvider>
      </QueryClientProvider>
    </Provider>
  </React.StrictMode>,
);
