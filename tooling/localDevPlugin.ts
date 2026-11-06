import type { Plugin } from 'vite'

export const LOCAL_DEV_MODULE = 'virtual:spinner-local-dev'
const resolved = '\0' + LOCAL_DEV_MODULE
// This adapter is safe in a clean checkout: the ignored implementation is
// optional during serve and never imported by a production build/preview.
export function localDevPlugin(enabled: boolean): Plugin {
  return {
    name: 'spinner-optional-local-tools',
    resolveId(id) { if (id === LOCAL_DEV_MODULE) return resolved },
    load(id) {
      if (id !== resolved) return
      return enabled ? 'export { default } from "/.local-dev/Panel.tsx"' : 'export default function LocalPanel() { return null }'
    },
    handleHotUpdate(context) {
      // Refresh must not retain a suspended import's component/runtime state.
      if (enabled && /\/\.local-dev\/(Panel\.tsx|saveTools\.ts|panel\.css)$/.test(context.file.replace(/\\/g, '/'))) {
        context.server.ws.send({ type: 'full-reload' })
        return []
      }
    },
  }
}
