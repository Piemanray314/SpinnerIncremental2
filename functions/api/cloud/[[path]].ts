import { handleCloud } from '../../../server/cloud/handler'
import type { CloudEnv } from '../../../server/cloud/types'
export const onRequest = ({ request, env }: { request: Request; env: CloudEnv }) => handleCloud(request, env)
