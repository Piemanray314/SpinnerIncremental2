import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { localDevPlugin } from './tooling/localDevPlugin.ts'

// https://vite.dev/config/
export default defineConfig(({ command, isPreview, mode }) => ({
  test: { include: mode === 'local-tools' ? ['.local-dev/*.test.{ts,tsx}'] : ['tests/**/*.test.{ts,tsx}'] },
  plugins: [react(), localDevPlugin(command === 'serve' && !isPreview && !['test','local-tools'].includes(mode) && existsSync(fileURLToPath(new URL('./.local-dev/Panel.tsx', import.meta.url))))],
}))
