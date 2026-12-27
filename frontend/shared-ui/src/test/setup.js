import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import { tokenStorage } from '../auth/tokenStorage';

afterEach(() => {
  cleanup();
  tokenStorage.clear();
});
