// Permanent catalog identities: X TT YYY. Do not renumber or reuse retired IDs.
// X is reserved; TT=00 Slots, TT=01 Wheels, TT=02 Slotcha, TT=03 Muffins; YYY identifies the upgrade.
export const UPGRADE = Object.freeze({
  tastyPies: '000000', scrumptiousPies: '000001', economicBoom: '000002', spinningForSlots: '000003', comboRotations: '000004', slottingForScraps:'000005',
  anotherOne: '001000', multipliers: '001001', additionalWheelSlot: '001002',
  fasterWheels: '001003', luckyWheels: '001004', powerWheels: '001005', infiniteEnergyGlitch: '001006', comboGamer:'001007', strongoCombo:'001008', comboCongo:'001009', scalingCombo:'001010', autospinInterval:'001011',
  regularMuffin:'003000',chocolateMuffin:'003001',appleMuffin:'003002',blueberryMuffin:'003003',bananaMuffin:'003004',raisinMuffin:'003005',lemonMuffin:'003006',fairnessMuffin:'003007',jumboMuffin:'003008',
  highQuality:'002000',qualityCheck:'002001',pristine:'002002',cleansing:'002003',rngManipulation:'002004',bargain:'002005',stackingTheWheel:'002006',winningFormula:'002007',
} as const)
export type UpgradeId = typeof UPGRADE[keyof typeof UPGRADE]
export const UPGRADE_IDS = Object.freeze(Object.values(UPGRADE))

// Frozen schema-6/7 name-key transition. Extend neither list for new content.
export const LEGACY_UPGRADE_MAP = Object.freeze({
  tastyPies: '000000', scrumptiousPies: '000001', economicBoom: '000002',
  fasterWheels: '001003', luckyWheels: '001004', powerWheels: '001005',
  anotherOne: '001000', multipliers: '001001', additionalWheelSlot: '001002',
  spinningForSlots: '000003', infiniteEnergyGlitch: '001006',
} as const)
export const LEGACY_V6_IDS = ['tastyPies', 'scrumptiousPies', 'economicBoom', 'fasterWheels', 'luckyWheels', 'powerWheels', 'anotherOne', 'multipliers', 'additionalWheelSlot'] as const
export const LEGACY_V7_IDS = [...LEGACY_V6_IDS, 'spinningForSlots', 'infiniteEnergyGlitch'] as const
export const LEGACY_SPIN_IDS = ['tastyPies', 'scrumptiousPies', 'economicBoom', 'fasterWheels', 'luckyWheels', 'powerWheels'] as const

// Frozen complete schema-13 global record domain.
export const V13_UPGRADE_IDS=Object.freeze(Object.values(LEGACY_UPGRADE_MAP))

// Frozen complete schema-14 domain; do not extend with later catalog entries.
export const V14_UPGRADE_IDS=Object.freeze([...V13_UPGRADE_IDS,'001007','001008','001009','001010'] as const)

// Frozen schema15..19 domain; future additions require their own source transition.
export const V15_UPGRADE_IDS=Object.freeze([...V14_UPGRADE_IDS,'000004'] as const)

export const V20_UPGRADE_IDS=Object.freeze([...V15_UPGRADE_IDS,'000005','002000','002001','002002','002003','002004','002005'] as const)

export const V21_UPGRADE_IDS=Object.freeze([...V20_UPGRADE_IDS,'001011'] as const)

// Schema22+ writes its own upgradeCatalog manifest from UPGRADE_IDS.
// Add new permanent IDs above; do not extend frozen V13..V21 source domains
// or bump the save schema for an additive upgrade.
