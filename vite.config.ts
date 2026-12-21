import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
const headers = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Resource-Policy': 'same-origin' };
export default defineConfig({plugins:[react(),tailwindcss()],server:{headers},preview:{headers},optimizeDeps:{exclude:['@ffmpeg/ffmpeg']}});
