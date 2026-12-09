"use client"

import { createContext, useContext, useState, useCallback, useMemo, useEffect } from "react"
import type { Dictionary, Language, Currency } from "./index"
import { registerLanguage, getDictionary, CURRENCY_CONFIG } from "./index"
import { useAuth } from "@/components/auth/AuthProvider"
import { supabase } from "@/lib/supabase"
import standard from "./standard"
import kellycaribe from "./kellycaribe"

registerLanguage("standard", standard)
registerLanguage("kellycaribe", kellycaribe)

function asLanguage(value: string | null | undefined): Language {
  return value === "kellycaribe" ? "kellycaribe" : "standard"
}

function asCurrency(value: string | null | undefined): Currency {
  return value === "EUR" ? "EUR" : "COP"
}

type LanguageContextValue = {
  t: Dictionary
  language: Language
  setLanguage: (lang: Language) => void
  currency: Currency
  setCurrency: (c: Currency) => void
  fmt: (n: number) => string
}

const LanguageContext = createContext<LanguageContextValue | null>(null)

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const { activeWorkspace, activeWorkspaceId, refreshWorkspace } = useAuth()
  const [language, setLanguageState] = useState<Language>(() => asLanguage(activeWorkspace?.language))
  const [currency, setCurrencyState] = useState<Currency>(() => asCurrency(activeWorkspace?.currency))

  useEffect(() => {
    const lang = asLanguage(activeWorkspace?.language)
    const cur = asCurrency(activeWorkspace?.currency)
    queueMicrotask(() => {
      setLanguageState(lang)
      setCurrencyState(cur)
    })
  }, [activeWorkspaceId, activeWorkspace])

  const persist = useCallback(
    async (nextCurrency: Currency, nextLanguage: Language) => {
      if (!activeWorkspace) return
      const { error } = await supabase.rpc("update_workspace_settings", {
        p_workspace_id: activeWorkspace.id,
        p_currency: nextCurrency,
        p_language: nextLanguage,
      })
      if (!error) await refreshWorkspace()
    },
    [activeWorkspace, refreshWorkspace],
  )

  const setLanguage = useCallback(
    (lang: Language) => {
      setLanguageState(lang)
      void persist(currency, lang)
    },
    [currency, persist],
  )

  const setCurrency = useCallback(
    (c: Currency) => {
      setCurrencyState(c)
      void persist(c, language)
    },
    [language, persist],
  )

  const t = useMemo(() => getDictionary(language), [language])

  const fmt = useMemo(() => {
    return (n: number) => {
      const cfg = CURRENCY_CONFIG[currency]
      // Hasta 2 decimales (igual que numeric(12,2) en la BD): nunca redondea el valor guardado
      const formatted = n.toLocaleString(cfg.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      return currency === "EUR" ? `${formatted} ${cfg.symbol}` : `${cfg.symbol}${formatted}`
    }
  }, [currency])

  return (
    <LanguageContext.Provider value={{ t, language, setLanguage, currency, setCurrency, fmt }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  const ctx = useContext(LanguageContext)
  if (!ctx) {
    throw new Error("useLanguage must be used within a LanguageProvider")
  }
  return ctx
}
