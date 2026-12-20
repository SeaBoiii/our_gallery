import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Locale } from '../i18n/copy'
import { LocaleContext } from './locale-context'

const LOCALE_KEY = 'an-gallery-locale'

/** Private browsing and some in-app browsers block storage; the choice then lasts for the visit. */
function initialLocale(): Locale {
  try {
    return window.localStorage.getItem(LOCALE_KEY) === 'ms' ? 'ms' : 'en'
  } catch {
    return 'en'
  }
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, updateLocale] = useState<Locale>(initialLocale)

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  const setLocale = (next: Locale) => {
    updateLocale(next)
    try { window.localStorage.setItem(LOCALE_KEY, next) } catch { /* keep the in-memory choice */ }
    document.documentElement.lang = next
  }

  const value = useMemo(
    () => ({ locale, setLocale, toggleLocale: () => setLocale(locale === 'en' ? 'ms' : 'en') }),
    [locale],
  )

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
}
