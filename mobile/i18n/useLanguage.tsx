import { useState, useEffect, createContext, useContext, useCallback } from "react"
import { Language, Dictionary, Currency } from "./types"
import { esStandard } from "./es"
import { esKellyCaribe } from "./kellycaribe"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/providers/AuthProvider"
import { setActiveCurrency } from "@/utils/format"

const dictionaries: Record<Language, Dictionary> = {
  standard: esStandard,
  kellycaribe: esKellyCaribe,
}

interface LanguageState {
  language: Language
  currency: Currency
  dictionary: Dictionary
  setLanguage: (lang: Language) => Promise<void>
  setCurrency: (cur: Currency) => Promise<void>
  t: (key: string) => string
}

const LanguageContext = createContext<LanguageState | null>(null)

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const { activeWorkspaceId, activeWorkspace, refreshWorkspace } = useAuth()
  const [language, setLanguageState] = useState<Language>("standard")
  const [currency, setCurrencyState] = useState<Currency>("COP")

  useEffect(() => {
    if (!activeWorkspace) return
    const lang = activeWorkspace.language
    const cur = activeWorkspace.currency
    if (lang === "standard" || lang === "kellycaribe") setLanguageState(lang)
    if (cur === "COP" || cur === "EUR") {
      setCurrencyState(cur)
      setActiveCurrency(cur)
    }
  }, [activeWorkspace])

  const persist = useCallback(
    async (next: { currency?: Currency; language?: Language }) => {
      if (!activeWorkspaceId) return
      const { error } = await supabase.rpc("update_workspace_settings", {
        p_workspace_id: activeWorkspaceId,
        p_currency: next.currency ?? null,
        p_language: next.language ?? null,
      })
      if (error) throw error
      await refreshWorkspace()
    },
    [activeWorkspaceId, refreshWorkspace]
  )

  const setLanguage = async (lang: Language) => {
    const previous = language
    setLanguageState(lang)
    try {
      await persist({ language: lang })
    } catch (err) {
      console.error("[KellyCash][Mobile][Language] persist failed", err)
      setLanguageState(previous)
    }
  }

  const setCurrency = async (cur: Currency) => {
    const previous = currency
    setCurrencyState(cur)
    setActiveCurrency(cur)
    try {
      await persist({ currency: cur })
    } catch (err) {
      console.error("[KellyCash][Mobile][Language] persist failed", err)
      setCurrencyState(previous)
      setActiveCurrency(previous)
    }
  }

  const dictionary = dictionaries[language]

  const t = (key: string): string => {
    const keys = key.split(".")
    let val: any = dictionary
    for (const k of keys) {
      if (val && typeof val === "object" && k in val) val = val[k]
      else return key
    }
    return typeof val === "string" ? val : key
  }

  return (
    <LanguageContext.Provider value={{ language, currency, dictionary, setLanguage, setCurrency, t }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  const ctx = useContext(LanguageContext)
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider")
  return ctx
}
