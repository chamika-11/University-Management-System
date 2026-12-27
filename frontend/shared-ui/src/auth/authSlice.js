import { createSlice } from '@reduxjs/toolkit';

/**
 * Auth state shared by every portal. Tokens are not kept here (see tokenStorage);
 * the slice only tracks who is signed in.
 *
 * status: 'initializing' until AuthBootstrap has tried to restore the session,
 * then 'ready'.
 */
const initialState = {
  user: null, // { id, email, role, profileType, status }
  isAuthenticated: false,
  status: 'initializing',
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials(state, action) {
      state.user = action.payload.user;
      state.isAuthenticated = true;
      state.status = 'ready';
    },
    sessionChecked(state) {
      state.status = 'ready';
    },
    logout(state) {
      state.user = null;
      state.isAuthenticated = false;
      state.status = 'ready';
    },
  },
});

export const { setCredentials, sessionChecked, logout } = authSlice.actions;
export const authReducer = authSlice.reducer;

export const selectAuth = (state) => state.auth;
export const selectUser = (state) => state.auth.user;
export const selectRole = (state) => state.auth.user?.role || null;
