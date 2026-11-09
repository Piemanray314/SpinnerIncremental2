import { V13_UPGRADE_IDS, V14_UPGRADE_IDS, V15_UPGRADE_IDS,V20_UPGRADE_IDS, V21_UPGRADE_IDS } from '../content/upgradeIds'
import { SaveProblem } from './errors'
const MANIFEST_PLAY_FORMAT = 18
const MANIFEST_SLOTCHA_FORMAT = 8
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
  if (schema <= 22) return 15
  if(schema===23)return 16
  return MANIFEST_PLAY_FORMAT
}
export const PRESERVING_ARCHIVES = [
  { before: 14, key: 'pre-combo-update-v14' },
  { before: 15, key: 'pre-item-protection-v15' },
  { before: 16, key: 'pre-slotcha-choices-v16' },
  { before: 17, key: 'pre-collection-qol-v17' },
  { before: 18, key: 'pre-resource-scaling-v18' },
  { before: 19, key: 'pre-guide-extension-v19' },
  { before: 20, key: 'pre-slotcha-upgrades-v20' },
  { before: 21, key: 'pre-autospin-interval-v21' },
  { before: 22, key: 'pre-upgrade-manifest-v22' },
  {before:23,key:'pre-muffin-monster-v23'},
  {before:24,key:'pre-feed-earnings-v24'},
] as const
// Historical field capabilities are isolated from the latest writer and validator.
export function sourceFormat(version: unknown) {
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 8 || version > 24)
    throw new SaveProblem('SAVE_VERSION', 'Unsupported save schema or encoding.')
  return {
    version,
    steps: 24 - version,
    legacy: version === 8,
    previous: version <= 9,
    capacityUpdate: version <= 10,
    currencyUpdate: version <= 11,
    oldState: version <= 12,
    beforeCombos: version <= 13,
    beforeProtection: version <= 14,
    upgradeIds:
      version <= 13 ? V13_UPGRADE_IDS : version === 14 ? V14_UPGRADE_IDS : version<=19?V15_UPGRADE_IDS:version===20?V20_UPGRADE_IDS:version===21?V21_UPGRADE_IDS:null,
    slotchaFormat: version === 10 ? 1 : version <= 12 ? 2 : version <= 15 ? 3 : version<=18?4:version===19?5:version<=22?6:version===23?7:MANIFEST_SLOTCHA_FORMAT,
  }
}
