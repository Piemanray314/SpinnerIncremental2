import type { GameState, Spin, Trace } from './legacyTypes'

// Captured version-1 shape and a center-landed 3-pie spin. No current engine factories.
const value = (n: string, label: string, source: string, currency: 'pies' | 'rotations' = 'pies'): Trace => ({ op: 'value', label, source, currency, target: currency === 'pies' ? 'running-pies' : 'total-rotations', value: n, children: [] })
const node = (op: 'add' | 'multiply' | 'divide', n: string, children: Trace[], label: string, source: string, currency: 'pies' | 'rotations' = 'pies'): Trace => ({ op, label, source, currency, target: currency === 'pies' ? 'running-pies' : 'total-rotations', value: n, children })
export function v1State(stage: 'fresh' | 'pending' | 'completed' = 'fresh'): GameState {
  const state: GameState = {
    version: 1, tuning: 'provisional-1', revision: 0, pies: '0', rotations: '0', lifetimePies: '0', lifetimeRotations: '0',
    slots: [
      { id: 's1', definition: 'pie1', bonus: '0' }, { id: 's2', definition: 'pie3', bonus: '0' }, { id: 's3', definition: 'pie1', bonus: '0' }, { id: 's4', definition: 'pie3', bonus: '0' },
      { id: 's5', definition: 'pie1', bonus: '0' }, { id: 's6', definition: 'add2', bonus: '0' }, { id: 's7', definition: 'times2', bonus: '0' },
    ],
    wheels: [
      { id: 'main', kind: 'main', slots: ['s1', 's2', 's3', 's4'], bonus: '0', angle: 315 },
      { id: 'add', kind: 'add', slots: ['s6'], bonus: '0', angle: 180 }, { id: 'multiply', kind: 'multiply', slots: ['s7'], bonus: '0', angle: 180 },
    ],
    inventory: ['s5'], nextSlot: 8, accepted: 0, settled: 0, pending: null, last: null, reducedMotion: false, diagnostics: [],
  }
  const spin: Spin = {
    id: 1, startedAt: 1000, durationMs: 2000,
    landings: [
      { wheelId: 'main', slotId: 's2', index: 1, from: 315, travel: 1350, to: 225, operation: 'pie', value: '3', base: '3', slotBonus: '0', wheelBonus: '0' },
      { wheelId: 'add', slotId: 's6', index: 0, from: 180, travel: 1080, to: 180, operation: 'add', value: '2', base: '2', slotBonus: '0', wheelBonus: '0' },
      { wheelId: 'multiply', slotId: 's7', index: 0, from: 180, travel: 1080, to: 180, operation: 'multiply', value: '2', base: '2', slotBonus: '0', wheelBonus: '0' },
    ],
    pies: node('multiply', '10', [node('add', '5', [value('3', 'Main slot s2 base', 'main'), value('2', 'Add support', 'add')], 'Running pie total', 'add'), value('2', 'Multiply support', 'multiply')], 'Running pie total', 'multiply'),
    rotations: node('divide', '9.75', [node('add', '3510', [node('add', '2430', [value('1350', 'Travel in degrees', 'main', 'rotations'), value('1080', 'Travel in degrees', 'add', 'rotations')], 'All wheel travel', 'all', 'rotations'), value('1080', 'Travel in degrees', 'multiply', 'rotations')], 'All wheel travel', 'all', 'rotations'), value('360', 'Degrees per rotation', 'all', 'rotations')], 'Actual rotations', 'all', 'rotations'),
  }
  if (stage !== 'fresh') { state.revision = 1; state.accepted = 1; state.pending = spin }
  if (stage === 'completed') {
    state.revision = 2; state.settled = 1; state.pending = null; state.last = spin
    state.pies = state.lifetimePies = '10'; state.rotations = state.lifetimeRotations = '9.75'; state.wheels[0].angle = 225
  }
  return state
}
