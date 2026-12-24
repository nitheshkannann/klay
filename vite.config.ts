import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    chunkSizeWarningLimit: 1200,
    rolldownOptions: { output: { entryFileNames: 'assets/app-[hash].js' } },
  },
  server: { proxy: { '/api': 'http://localhost:8787' } },
})
