import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // shared-ui is linked from the workspace; make sure it uses this app's single copy of these libraries.
  resolve: { dedupe: ['react', 'react-dom', 'react-redux', 'react-router-dom', '@tanstack/react-query', '@reduxjs/toolkit'] },
  server: { port: 3000 },
});
