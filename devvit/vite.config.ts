import { devvit } from '@devvit/start/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { packageDesktopPost } from './scripts/desktop-post.ts';

export default defineConfig({
  base: './',
  build: { assetsDir: '' },
  plugins: [react(), devvit(), packageDesktopPost()],
});
