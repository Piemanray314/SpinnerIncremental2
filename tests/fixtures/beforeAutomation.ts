import type {StoredState} from '../../src/persistence/codec'
// Compare unchanged economic checkpoints with the captured schema29 wire shape.
// New presentation/filter fields and the preserving revisions are excluded;
// recorded expected hashes and all paid values remain independent literals.
export function beforeAutomation(wire:StoredState){const old=structuredClone(wire) as unknown as {version:number;revision:number;slotcha:{instant?:boolean};prestige:{automation:{slotchaFilter?:unknown;upgrades?:unknown;enabled?:boolean}}};old.version=29;old.revision-=3;delete old.slotcha.instant;delete old.prestige.automation.slotchaFilter;delete old.prestige.automation.upgrades;delete old.prestige.automation.enabled;return old}
