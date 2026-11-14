import { PI_DIGITS } from '../data/piDigits'
import {PI_LAST_START,PI_ANSWER_LENGTH} from '../../src/services/resetProtocol'
export {PI_LENGTH,PI_LAST_START} from '../../src/services/resetProtocol'
export function piAnswer(start: number): string {
  if (!Number.isSafeInteger(start) || start < 1 || start > PI_LAST_START) throw new RangeError('Invalid pi digit index.')
  return PI_DIGITS.slice(start - 1, start + PI_ANSWER_LENGTH - 1)
}
export function randomPiStart(draw: () => number = () => crypto.getRandomValues(new Uint32Array(1))[0]): number {
  const limit = Math.floor(0x100000000 / PI_LAST_START) * PI_LAST_START
  let value: number
  do { value = draw() } while (value >= limit)
  return value % PI_LAST_START + 1
}
