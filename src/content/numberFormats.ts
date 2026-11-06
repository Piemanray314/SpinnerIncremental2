// Persisted presentation preference; never an economic input.
export const NUMBER_FORMATS = ['standard', 'scientific', 'letters', 'silly'] as const
export type NumberFormat = typeof NUMBER_FORMATS[number]
export const isNumberFormat = (value: unknown): value is NumberFormat => typeof value === 'string' && NUMBER_FORMATS.some(mode => mode === value)
