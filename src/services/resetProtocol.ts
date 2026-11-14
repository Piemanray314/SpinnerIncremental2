// Shared protocol bounds only. The digit dataset is server-only.
export const PI_LENGTH=1000000
export const PI_ANSWER_LENGTH=10
export const PI_LAST_START=PI_LENGTH-PI_ANSWER_LENGTH+1
export const PI_CHALLENGE_MS=10*60*1000
export const validPiAnswer=(value:unknown):value is string=>typeof value==='string'&&/^\d{10}$/.test(value)
