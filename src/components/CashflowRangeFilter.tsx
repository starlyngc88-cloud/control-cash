"use client"

import { useCashflowFilter } from "@/components/contexts/CashflowFilterContext"
import { ChevronLeft, ChevronRight } from "lucide-react"

const pad = (n: number) => String(n).padStart(2, "0")
const toYmd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

const shiftMonth = (months: number, baseStart?: string) => {
  const base = baseStart ? new Date(baseStart + "T00:00:00") : new Date()
  const target = new Date(base.getFullYear(), base.getMonth() + months, 1)
  const start = toYmd(target)
  const end = toYmd(new Date(target.getFullYear(), target.getMonth() + 1, 0))
  return { start, end }
}

type RangePreset = { key: string; label: string; start: string; end: string }

function buildRangePresets(): RangePreset[] {
  const now = new Date()
  const y = now.getFullYear()
  const monthStart = toYmd(new Date(y, now.getMonth(), 1))
  const monthEnd = toYmd(new Date(y, now.getMonth() + 1, 0))

  const qStart = new Date(y, now.getMonth() - 2, 1)
  const quarterStart = toYmd(qStart)
  const quarterEnd = monthEnd

  return [
    { key: "month", label: "Este mes", start: monthStart, end: monthEnd },
    { key: "quarter", label: "Trimestre", start: quarterStart, end: quarterEnd },
    { key: "year", label: "Año", start: `${y}-01-01`, end: toYmd(new Date(y, 11, 31)) },
  ]
}

export function CashflowRangeFilter() {
  const { startDate, setStartDate, endDate, setEndDate } = useCashflowFilter()
  const rangePresets = buildRangePresets()
  const previousMonth = shiftMonth(-1, startDate)
  const nextMonth = shiftMonth(1, startDate)

  return (
    <div className="flex items-center gap-2 flex-wrap justify-center">
      <div className="flex rounded-lg border border-slate-200 overflow-hidden">
        {rangePresets.map((preset) => {
          const active = startDate === preset.start && endDate === preset.end
          return (
            <button
              key={preset.key}
              onClick={() => {
                setStartDate(preset.start)
                setEndDate(preset.end)
              }}
              className={`px-3 py-1 text-xs font-medium transition-colors ${active ? "bg-indigo-600 text-white" : "text-slate-500 hover:bg-slate-100"}`}
            >
              {preset.label}
            </button>
          )
        })}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => { setStartDate(previousMonth.start); setEndDate(previousMonth.end) }}
          aria-label="Mes anterior"
          className="h-6 w-6 flex items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-100 transition-colors"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="px-2 py-1 text-xs border border-slate-200 rounded-lg bg-white"
        />
        <span className="text-xs text-slate-400">a</span>
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="px-2 py-1 text-xs border border-slate-200 rounded-lg bg-white"
        />
        <button
          type="button"
          onClick={() => { setStartDate(nextMonth.start); setEndDate(nextMonth.end) }}
          aria-label="Mes siguiente"
          className="h-6 w-6 flex items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-100 transition-colors"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}