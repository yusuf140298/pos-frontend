import { realpathSync } from 'node:fs'
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/**
 * Canonical project path. On Windows the shell can report the drive letter in a
 * different case (c:\ vs C:\) than Node's resolver, which makes Vite bundle the
 * same module (e.g. React) twice. Resolving the real path keeps every id consistent.
 */
const projectRoot = realpathSync.native(import.meta.dirname)

// https://vite.dev/config/
export default defineConfig({
  root: projectRoot,
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.join(projectRoot, 'src'),
    },
    dedupe: ['react', 'react-dom'],
  },
})
