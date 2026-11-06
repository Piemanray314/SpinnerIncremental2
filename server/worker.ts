import { handleCloud } from './cloud/handler'
import type { CloudEnv } from './cloud/types'
export interface WorkerEnv extends CloudEnv { ASSETS: { fetch(request: Request): Promise<Response> } }
export default {
  fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const path = new URL(request.url).pathname
    return path === '/api/cloud' || path.startsWith('/api/cloud/') ? handleCloud(request, env) : env.ASSETS.fetch(request)
  },
}
