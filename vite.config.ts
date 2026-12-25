import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function collectDistFiles(dir: string, rootDir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectDistFiles(full, rootDir, out);
    } else {
      const rel = '/' + path.relative(rootDir, full).replace(/\\/g, '/');
      if (rel === '/sw.js' || rel.endsWith('.map')) continue;
      // Keep install-time precache lean: only modern .woff2 fonts and core shell assets
      // (skip legacy .ttf/.woff, large .pngs, and the ~1MB mascot-data chunk which is runtime-cached on demand)
      if (entry.name.startsWith('mascot-data')) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (['.html', '.js', '.css', '.woff2', '.svg', '.webmanifest'].includes(ext)) {
        out.push(rel);
      }
    }
  }
  return out;
}

function offlinePrecacheSwPlugin(): Plugin {
  return {
    name: 'graphrs-offline-precache-sw',
    apply: 'build',
    closeBundle() {
      const outDir = path.resolve(__dirname, 'dist');
      const swPath = path.join(outDir, 'sw.js');
      if (!fs.existsSync(swPath)) return;

      const files = Array.from(new Set(['/', ...collectDistFiles(outDir, outDir)]));
      const version = Date.now().toString(36);
      let swCode = fs.readFileSync(swPath, 'utf8');
      swCode = swCode.replace('__BUILD_VERSION__', version);
      swCode = swCode.replace(
        /\/\*__PRECACHE_ASSETS__\*\/\s*\[[\s\S]*?\];/,
        `${JSON.stringify(files, null, 2)};`
      );
      fs.writeFileSync(swPath, swCode, 'utf8');
    },
  };
}

export default defineConfig({
  plugins: [react(), offlinePrecacheSwPlugin()],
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
          if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/')) {
            return 'react-vendor';
          }
        },
      },
    },
  },
});
