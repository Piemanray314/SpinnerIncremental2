import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { localDevPlugin } from './tooling/localDevPlugin.ts'

// https://vite.dev/config/
export default defineConfig(({ command, isPreview, mode }) => ({
  plugins: [react(), localDevPlugin(command === 'serve' && !isPreview && mode !== 'test' && existsSync(fileURLToPath(new URL('./.local-dev/Panel.tsx', import.meta.url))))],
}))
