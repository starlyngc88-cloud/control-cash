"use client"

import type { ElementType } from "react"

import { cn } from "@/lib/utils"

export type DashboardTab = {
  value: string
  label: string
  icon: ElementType
  badge?: number
}

type Props = {
  tabs: DashboardTab[]
  value: string
  onChange: (value: string) => void
}

export function DashboardTabs({ tabs, value, onChange }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200 w-fit">
      {tabs.map((tab) => {
        const isActive = tab.value === value
        const Icon = tab.icon

        return (
          <button
            key={tab.value}
            type="button"
            onClick={() => onChange(tab.value)}
            aria-pressed={isActive}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all",
              isActive
                ? "bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200"
                : "text-slate-500 hover:text-slate-700"
            )}
          >
            <Icon className="size-3.5" />
            {tab.label}
            {tab.badge ? (
              <span className="inline-flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold tabular-nums">
                {tab.badge}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
