import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';

function injectSwPrecachePlugin(): Plugin {
  return {
    name: 'minsora-sw-precache-injector',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      const swPath = path.join(distDir, 'sw.js');
      const assetsDir = path.join(distDir, 'assets');
      if (!fs.existsSync(swPath)) return;

      const builtAssets: string[] = [];
      if (fs.existsSync(assetsDir)) {
        for (const file of fs.readdirSync(assetsDir)) {
          if (/\.(js|css|woff|woff2|svg|png|webp|jpg)$/i.test(file)) {
            builtAssets.push(`/assets/${file}`);
          }
        }
      }

      const baseAssets = [
        '/',
        '/index.html',
        '/manifest.json',
        '/icon.svg',
        '/pwa-192x192.png',
        '/pwa-512x512.png',
        '/pwa-maskable-512x512.png',
        '/apple-touch-icon.png',
        ...builtAssets
      ];

      const swRaw = fs.readFileSync(swPath, 'utf8');
      const uniqueVersion = `minsora-pos-static-${Date.now().toString(36)}`;
      const updatedSw = swRaw
        .replace(
          /const CACHE_VERSION = '[^']+';/,
          `const CACHE_VERSION = '${uniqueVersion}';`
        )
        .replace(
          /const PRECACHE_ASSETS = \[[\s\S]*?\];/,
          `const PRECACHE_ASSETS = ${JSON.stringify(baseAssets, null, 2)};`
        );

      fs.writeFileSync(swPath, updatedSw, 'utf8');
    }
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), injectSwPrecachePlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    preview: {
      allowedHosts: true as const,
    },
  };
});
