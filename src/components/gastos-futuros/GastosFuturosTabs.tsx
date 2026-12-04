"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Calendar, Crosshair } from "lucide-react"

import { cn } from "@/lib/utils"
import { useLanguage } from "@/i18n/useLanguage"

export function GastosFuturosTabs() {
  const pathname = usePathname()
  const { t } = useLanguage()
  const dict = t.gastosFuturos

  const tabs = [
    { href: "/gastos-futuros", label: dict.tabPlanning, icon: Crosshair },
    { href: "/gastos-futuros/recurrentes", label: dict.tabRecurring, icon: Calendar },
  ]

  return (
    <div className="flex flex-wrap items-center gap-1 mb-3 bg-slate-100 p-0.5 rounded-lg border border-slate-200 w-fit">
      {tabs.map((tab) => {
        const isActive = pathname === tab.href
        const Icon = tab.icon
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all",
              isActive
                ? "bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200"
                : "text-slate-500 hover:text-slate-700"
            )}
          >
            <Icon className="size-3.5" />
            {tab.label}
          </Link>
        )
      })}
    </div>
  )
}
