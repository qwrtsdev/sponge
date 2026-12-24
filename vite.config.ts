import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  base: './',
  build: { target: 'es2024', chunkSizeWarningLimit: 700 },
  test: { include: ['tests/**/*.test.ts'] },
})
