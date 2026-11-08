import { CloudError } from './http'
// Receipt times remain server-owned. Old clients and arbitrarily old offline
// reports remain valid; a clock anomaly never becomes a permanent account flag.
export const MAX_FUTURE_REPORT_MS = 5 * 60 * 1000
export function checkReportedAt(value: unknown, now: number): void {
  if (value === undefined) return
  if (!Number.isSafeInteger(value) || Number(value) < 0)
    throw new CloudError(
      'timestamp',
      422,
      'The report timestamp is invalid. Check your device clock and retry.',
    )
  if (Number(value) > now + MAX_FUTURE_REPORT_MS)
    throw new CloudError(
      'timestamp_future',
      422,
      'Your device clock is ahead of the server. Check its time and retry.',
    )
}
