import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: false,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('pi_animations.json')) return 'mascot-data';
          if (id.includes('node_modules/katex')) return 'katex';
          if (id.includes('node_modules/@supabase')) return 'supabase';
        },
      },
    },
  },
});
