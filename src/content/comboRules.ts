// Frozen calculation-format-8 interpretation. Future incompatible changes need a new format.
export const COMBO_RULES_V1=Object.freeze({baseCriticalMultiplier:'2',initialCoefficient:'1.1',coefficientPerLevel:'0.1',initialExponent:'1',exponentPerLevel:'0.01',initialCap:10,maxCongoLevel:90})

// Frozen format-9 rules; format 8 retains COMBO_RULES_V1.
export const COMBO_RULES_V2=Object.freeze({...COMBO_RULES_V1,firstFactor:'1.1',initialGrowth:'0.1'})
