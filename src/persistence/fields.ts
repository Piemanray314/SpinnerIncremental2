import { record } from './schema'
import { requireCheck } from './errors'
export function object(raw: unknown): Record<string, unknown> { requireCheck(record(raw), 'SAVE_SHAPE', 'Invalid saved object.'); return raw }
export function text(raw: unknown): string { requireCheck(typeof raw === 'string' && raw.length <= 512, 'SAVE_SHAPE', 'Invalid saved text.'); return raw }
export function number(raw: unknown): number { requireCheck(typeof raw === 'number' && Number.isFinite(raw), 'SAVE_SHAPE', 'Invalid saved number.'); return raw }
export function boolean(raw: unknown): boolean { requireCheck(typeof raw === 'boolean', 'SAVE_SETTINGS', 'Invalid saved setting.'); return raw }
export function choice<T extends string>(raw: unknown, choices: readonly T[]): T { requireCheck(typeof raw === 'string' && choices.some(c => c === raw), 'SAVE_SHAPE', 'Unsupported saved field.'); return raw as T }
export function list<T>(raw: unknown, maximum: number, read: (value: unknown) => T): T[] { requireCheck(Array.isArray(raw) && raw.length <= maximum, 'SAVE_SIZE', 'Invalid or oversized saved list.'); return Array.from(raw, read) }
export function tuple(raw: unknown, length: number): unknown[] { requireCheck(Array.isArray(raw) && raw.length === length, 'SAVE_SHAPE', 'Invalid saved tuple.'); return raw }
