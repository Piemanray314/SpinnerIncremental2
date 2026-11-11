import { assertNever, ConfigurationError } from './errors'
import type { Currency, SpinCurrency, EffectKind, ItemType, SlotEffect } from './types'

export function effectType(kind: EffectKind): ItemType {
  switch (kind) {
    case 'resource': return 'Resource'
    case 'add': case 'multiply': return 'Support'
    case 'modifier': return 'Modifier'
    default: return assertNever(kind, 'Slot type')
  }
}
export function assertRewardEffect(kind: EffectKind | 'none'): void {
  switch (kind) {
    case 'resource': case 'add': case 'multiply': case 'none': return
    case 'modifier': throw new ConfigurationError('EFFECT_UNSUPPORTED', 'Modifier reward behavior is not defined.')
    default: return assertNever(kind, 'Reward effect')
  }
}
export function effectCurrency(effect: SlotEffect, main: Currency): Currency {
  switch (effect.type) {
    case 'resource': return effect.currency
    case 'add': case 'multiply': return effect.target === 'main' ? main : effect.target
    case 'modifier': return main // Reserved preview only; reward dispatch rejects it.
    default: return assertNever(effect, 'Effect currency')
  }
}

export function spinCurrency(currency:Currency):SpinCurrency{
 if(currency==='muffins')throw new ConfigurationError('EFFECT_UNSUPPORTED','Muffins are not a spin resource.')
 return currency
}
