import { createContext, useContext, useEffect, useState } from 'react'
import { en } from './en.ts'
import { fi, type Messages } from './fi.ts'

export type Language = 'fi' | 'en'
const messages: Record<Language, Messages> = { fi, en }
const STORAGE_KEY = 'language'

function initialLanguage(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'fi' || saved === 'en') return saved
  } catch {
    // Storage can be blocked; fall through to the browser language.
  }
  return navigator.language.toLowerCase().startsWith('en') ? 'en' : 'fi'
}

export function useLanguageState() {
  const [language, setLanguage] = useState(initialLanguage)
  const t = messages[language]
  useEffect(() => {
    document.documentElement.lang = language
    document.title = t.title
  }, [language, t])

  const toggle = () => {
    const next = language === 'fi' ? 'en' : 'fi'
    setLanguage(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // The choice still applies to this visit.
    }
  }
  return { language, t, toggle }
}

export const LanguageContext = createContext<{ language: Language; t: Messages }>({ language: 'fi', t: fi })
export const useLanguage = () => useContext(LanguageContext)
