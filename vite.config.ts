import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Use relative base so the app deploys cleanly to GitHub Pages
// (e.g., https://<user>.github.io/ic2-master/) or any subfolder.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
  },
});
