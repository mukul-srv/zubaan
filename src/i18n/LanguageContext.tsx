import { createContext, useContext } from 'react'
import type { Language } from '../types/pact'

export const LanguageContext = createContext<Language>('hinglish')

export function useLanguage(): Language {
  return useContext(LanguageContext)
}
