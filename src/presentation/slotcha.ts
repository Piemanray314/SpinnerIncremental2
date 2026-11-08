import { currencyName } from './currencies'
import type { SlotchaKind } from '../game/slotchaTypes'
// Labels are presentation only; currency kinds use the central display metadata.
export const SLOTCHA_NAMES: Readonly<Record<SlotchaKind, string>> = { pies: currencyName('pies', undefined, 'title'), rotations: currencyName('rotations', undefined, 'title'), addition: 'Addition', multiplier: 'Multiplier',scraps:currencyName('scraps',undefined,'title') }
