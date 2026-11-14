import {acceptedResourceTerms} from './acceptedResourceTerms'
import { calculateWithCombos } from './combos'
import type { nonPieTerms, compressedScale } from './calculationV6'
import { leaf, operation } from './calculationV1'
import { findTrace } from './explanation'
import { assertNever, CalculationError } from './errors'
import type { Landing, ComboInputs, Trace, SpinUpgrades } from './types'
// Distribute only the non-pie chain into its additive sources. A multiplier
// attaches to earlier contributions only; additions after it never inherit it.
export function resourceRewards(
  landings: Landing[],
  inputs: ComboInputs,
  upgrades: SpinUpgrades,
  comboRotations: boolean,
  terms: typeof nonPieTerms,
  compress: typeof compressedScale,
  selected?: 'rotations'|'scraps',
  prepared?: ReturnType<typeof calculateWithCombos>,
  reuseAcceptedTerms=false,
) {
  const currency=selected??'rotations'
  // Reuse the frozen pie/travel/critical/combo calculation with non-pie slot
  // operations omitted. This avoids calculating an enormous uncompressed payout.
  const result = prepared ?? calculateWithCombos(
    landings.map((l) => (l.currency === 'pies' ? l : { ...l, operation: 'none',...(selected!==undefined&&l.currency==='scraps'?{currency:'rotations' as const}:{}) })),
    inputs,
    comboRotations,
  )
  const contributions: {
    source: string
    name: string
    base: Trace
    trueScale: Trace
    other: Trace
  }[] = []
  for (const l of landings) {
    if (l.currency === 'pies') continue
    if(l.currency!==currency){if(selected!==undefined&&(l.currency==='rotations'||l.currency==='scraps'))continue;throw new CalculationError('RESOURCE_CURRENCY','Unsupported spin resource.')}
    switch (l.operation) {
      case 'resource':
      case 'add': {
        if (!l.effect || !l.slotId)
          throw new CalculationError('RESOURCE_TERMS', 'Missing accepted source.')
        const sourceTerms = (reuseAcceptedTerms?acceptedResourceTerms(l.calculation,l.slotId,currency):null) ?? terms(
          { id: l.slotId, level: l.slotLevel, quality: l.slotQuality!, purity: l.slotPurity! },
          { effect: l.effect, levelRule: l.levelRule },
          l.wheelLevel,
          l.wheelType!,
          upgrades,
          l.currency,
        )
        contributions.push({ source: l.slotId, name: l.wheelName, ...sourceTerms })
        break
      }
      case 'multiply':
        for (const c of contributions)
          c.other = operation(
            'multiply',
            [c.other, l.calculation],
            l.wheelName + ': Later Support',
            c.source,
            currency,
            'factor',
            'reward',
            'resource.otherScales',
          )
        break
      case 'none':
        break
      case 'modifier':
        throw new CalculationError('RESOURCE_EFFECT', 'Modifier rewards are not defined.')
      default:
        return assertNever(l.operation, 'Resource reward operation')
    }
  }
  let resources = leaf(
    '0',
    'Starting Resource Total',
    'all',
    currency,
    currency,
    'reward',
    'reward.start',
  )
  for (const c of contributions) {
    const other = operation(
      'multiply',
      [c.other, result.globalMultiplier],
      'Other Factors',
      c.source,
      currency,
      'factor',
      'reward',
      'resource.otherScales',
    )
    const scaledBase = operation(
      'multiply',
      [c.base, c.trueScale],
      'Base & Wheel Level',
      c.source,
      currency,
      currency,
      'reward',
      'resource.trueProduction',
    )
    const earned = operation(
      'multiply',
      [scaledBase, compress(other, c.source, currency, 'reward')],
      c.name + ': Non-Pie Contribution',
      c.source,
      currency,
      currency,
      'reward',
      'resource.contribution',
    )
    resources = operation(
      'add',
      [resources, earned],
      c.name + ': Add Resource',
      c.source,
      currency,
      currency,
      'reward',
      'reward.add',
    )
  }
  resources = { ...resources, term: currency==='scraps'?'reward.scraps':'reward.resourceRotations' }
  if(currency==='scraps')return {...result,scraps:resources}
  const physical = findTrace(result.rotations, (t) => t.term === 'travel.rotations')
  if (!physical) throw new CalculationError('RESOURCE_TRAVEL', 'Missing physical rotations.')
  let rotations = operation(
    'add',
    [physical, resources],
    'Total Rotations',
    'all',
    currency,
    currency,
    'reward',
    'reward.rotations',
  )
  const flat = findTrace(result.rotations, (t) => t.term === 'combo.rotationsSum')
  if (flat)
    rotations = operation(
      'add',
      [{ ...rotations, term: 'reward.rotationSources' }, flat],
      'Total Rotations',
      'all',
      currency,
      currency,
      'reward',
      'reward.rotations',
    )
  return { ...result, rotations }
}
