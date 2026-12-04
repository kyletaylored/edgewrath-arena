// Local test harness only. Not part of the Playground upload.
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';

export default defineConfig({
  root: 'dev',
  plugins: [react(), tailwindcss()],
  // PORT lets several worktrees run dev servers side by side.
  server: {port: Number((globalThis as {process?: {env: Record<string, string | undefined>}}).process?.env.PORT ?? 5199), host: true},
  build: {outDir: '../dist', emptyOutDir: true},
});
