import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * COOP + COEP make the page "cross-origin isolated", which is the precondition
 * for performance.measureUserAgentSpecificMemory(). All assets are same-origin
 * (no CDN, no web fonts) so require-corp costs us nothing.
 */
const isolationHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

const apiProxy = { '/api': { target: 'http://127.0.0.1:8787', changeOrigin: true } };

export default defineConfig({
  plugins: [react()],
  server: { headers: isolationHeaders, proxy: apiProxy },
  preview: { headers: isolationHeaders, proxy: apiProxy },
  build: {
    target: 'es2020',
    cssCodeSplit: true,
    sourcemap: false,
    modulePreload: { polyfill: false },
    // three.js is ~600 KB minified: it only ever lives in the lazily loaded 3D chunk.
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three';
          if (id.includes('node_modules/react')) return 'react';
        },
      },
    },
  },
});
