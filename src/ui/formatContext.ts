import { createContext } from 'react'
import type { FormatOptions } from '../presentation/numbers'

// UI scope only. Pure formatters receive these options explicitly.
export const FormatContext = createContext<FormatOptions>({})
