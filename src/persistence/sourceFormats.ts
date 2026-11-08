import { V13_UPGRADE_IDS, V14_UPGRADE_IDS, V15_UPGRADE_IDS,V20_UPGRADE_IDS } from '../content/upgradeIds'
import { SaveProblem } from './errors'
// Upper accepted format at each source checkpoint. These are compatibility
// contracts, not current tuning. Unknown newer schemas are handled by the decoder.
export function maxPlayFormat(schema: number): number {
  if (schema <= 8) return 6
  if (schema <= 13) return 7
  if (schema === 14) return 8
  if (schema <= 16) return 10
  if (schema === 17) return 11
  if (schema === 18) return 12
  if(schema===19)return 14
  return 15
}
export const PRESERVING_ARCHIVES = [
  { before: 14, key: 'pre-combo-update-v14' },
  { before: 15, key: 'pre-item-protection-v15' },
  { before: 16, key: 'pre-slotcha-choices-v16' },
  { before: 17, key: 'pre-collection-qol-v17' },
  { before: 18, key: 'pre-resource-scaling-v18' },
  { before: 19, key: 'pre-guide-extension-v19' },
  { before: 20, key: 'pre-slotcha-upgrades-v20' },
] as const
// Historical field capabilities are isolated from the latest writer and validator.
export function sourceFormat(version: unknown) {
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 8 || version > 20)
    throw new SaveProblem('SAVE_VERSION', 'Unsupported save schema or encoding.')
  return {
    version,
    steps: 20 - version,
    legacy: version === 8,
    previous: version <= 9,
    capacityUpdate: version <= 10,
    currencyUpdate: version <= 11,
    oldState: version <= 12,
    beforeCombos: version <= 13,
    beforeProtection: version <= 14,
    upgradeIds:
      version <= 13 ? V13_UPGRADE_IDS : version === 14 ? V14_UPGRADE_IDS : version<=19?V15_UPGRADE_IDS:V20_UPGRADE_IDS,
    slotchaFormat: version === 10 ? 1 : version <= 12 ? 2 : version <= 15 ? 3 : version<=18?4:version===19?5:6,
  }
}
