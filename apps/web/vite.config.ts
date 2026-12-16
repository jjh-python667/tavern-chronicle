import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3456',
        changeOrigin: true,
        ws: true
      }
    }
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const clean = id.replace(/\\/g, '/');
          if (clean.endsWith('/utils/battleZones.ts')) return 'battle-zones';
          if (clean.includes('/modules/taxonomy.')) return 'scenario-taxonomy';
          if (clean.endsWith('/flagships/poster.ts')) return 'ending-poster';
          if (clean.includes('/flagships/')) return 'flagship-theaters';
          if (clean.includes('node_modules/react-dom') || clean.includes('node_modules/react/') || clean.includes('node_modules/scheduler/')) {
            return 'vendor-react';
          }
          if (clean.includes('node_modules/lucide-react')) {
            return 'vendor-icons';
          }
          if (clean.includes('node_modules/')) {
            return 'vendor-misc';
          }
        }
      }
    }
  }
});
