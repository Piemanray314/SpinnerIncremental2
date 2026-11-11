import {requestAddress} from './routes'
const UTF8_ENCODER=new TextEncoder(),UTF8_DECODER=new TextDecoder('utf-8',{fatal:true})
import type { CloudEnv } from './types'
export class CloudError extends Error {
  readonly code: string; readonly status: number; readonly retryAt?: number
  constructor(code: string, status: number, message: string, retryAt?: number) { super(message); this.code = code; this.status = status; this.retryAt = retryAt }
}
export function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' } })
}
export function origin(env: CloudEnv): string | null {
  try {
    const u = new URL(env.CLOUD_ORIGIN ?? '')
    return u.origin === env.CLOUD_ORIGIN && (u.protocol === 'https:' || u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)) ? u.origin : null
  } catch { return null }
}
export const configured = (env: CloudEnv) => !!(env.SPINNER_DB && origin(env) && /^\d{17,20}$/.test(env.DISCORD_CLIENT_ID ?? '') && env.DISCORD_CLIENT_SECRET && /^\d{17,20}$/.test(env.OWNER_DISCORD_ID ?? ''))
export function sameOrigin(request: Request, env: CloudEnv) {
  const expected = origin(env)
  if (!expected || requestAddress(request).origin !== expected) throw new CloudError('origin', 403, 'Use the configured game address for cloud progress.')
  if (request.method === 'POST' && (request.headers.get('Origin') !== expected || request.headers.get('X-Spinner-Request') !== '1')) throw new CloudError('csrf', 403, 'Refresh the game before trying again.')
}
export async function readJson(request: Request, limit: number): Promise<unknown> {
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) throw new CloudError('content_type', 415, 'Cloud requests must contain JSON.')
  if (Number(request.headers.get('Content-Length')) > limit) throw new CloudError('size', 413, 'This save is too large for cloud storage.')
  const reader = request.body?.getReader()
  if (!reader) throw new CloudError('input', 400, 'Missing cloud request.')
  const chunks: Uint8Array[] = []; let length = 0
  try { while (true) { const next = await reader.read(); if (next.done) break; length += next.value.length; if (length > limit) { await reader.cancel(); throw new CloudError('size', 413, 'This save is too large for cloud storage.') }; chunks.push(next.value) } }
  finally { reader.releaseLock() }
  const bytes = new Uint8Array(length); let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length }
  try { return JSON.parse(UTF8_DECODER.decode(bytes)) }
  catch { throw new CloudError('input', 400, 'The cloud request is not valid JSON.') }
}
export const randomToken = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, '0')).join('')
export async function hash(text: string) { return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', UTF8_ENCODER.encode(text))), n => n.toString(16).padStart(2, '0')).join('') }
export function cookies(request: Request): Record<string, string> {
  return Object.fromEntries((request.headers.get('Cookie') ?? '').split(';').map(c => c.trim().split('=')).filter(pair => pair.length === 2))
}
export const cookieName = (env: CloudEnv, kind: 'session' | 'oauth') => (origin(env)?.startsWith('https:') ? '__Host-spinner_' : 'spinner_dev_') + kind
export function cookie(env: CloudEnv, kind: 'session' | 'oauth', value: string, seconds: number) {
  return `${cookieName(env, kind)}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${origin(env)?.startsWith('https:') ? '; Secure' : ''}`
}
