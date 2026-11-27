import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000', // Your backend
        changeOrigin: true,
        secure: false,
      },
      '/uploads': {
        target: 'http://localhost:5000', // Proxy legacy uploads to backend
        changeOrigin: true,
        secure: false,
      },
      '/media-dev': {
        target: 'http://localhost:5000', // Proxy local development media
        changeOrigin: true,
        secure: false,
      },
      '/media': {
        target: 'http://localhost:5000', // Proxy persistent VPS media
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
