import { configureStore } from '@reduxjs/toolkit';
import { authReducer } from '@ulms/shared-ui';

export const store = configureStore({
  reducer: {
    auth: authReducer,
  },
});
