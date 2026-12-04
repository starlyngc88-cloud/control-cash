"use client"

import { useMemo, useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"

import { cn, toLocalDateString, todayString } from "@/lib/utils"
import { getRecurringSemaforoColor, semaforoClasses } from "@/lib/recurring"
import type { RecurringCommitment } from "@/types"

const WEEK_DAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]

type Props = {
  commitments: RecurringCommitment[]
  compact?: boolean
  selectedDate?: string | null
  onSelectDate?: (date: string | null) => void
}

export function RecurringCalendar({
  commitments,
  compact = false,
  selectedDate,
  onSelectDate,
}: Props) {
  const [viewDate, setViewDate] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })

  const today = todayString()
  const year = viewDate.getFullYear()
  const month = viewDate.getMonth()
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7

  const commitmentsByDate = useMemo(() => {
    const map = new Map<string, RecurringCommitment[]>()
    for (const commitment of commitments) {
      const list = map.get(commitment.next_due_date) ?? []
      list.push(commitment)
      map.set(commitment.next_due_date, list)
    }
    return map
  }, [commitments])

  const monthLabel = viewDate.toLocaleDateString("es-CO", {
    month: "long",
    year: "numeric",
  })

  const changeMonth = (delta: number) => {
    setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1))
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation()
            changeMonth(-1)
          }}
          className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          aria-label="Mes anterior"
        >
          <ChevronLeft className="size-3.5" />
        </button>
        <p className="text-xs font-semibold text-slate-700 capitalize">{monthLabel}</p>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation()
            changeMonth(1)
          }}
          className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          aria-label="Mes siguiente"
        >
          <ChevronRight className="size-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {WEEK_DAYS.map((day) => (
          <div
            key={day}
            className="text-center text-[9px] font-medium text-slate-400 uppercase tracking-wide"
          >
            {day}
          </div>
        ))}

        {Array.from({ length: totalCells }, (_, index) => {
          const day = index - firstWeekday + 1
          if (day < 1 || day > daysInMonth) {
            return <div key={`empty-${index}`} />
          }

          const dateStr = toLocalDateString(new Date(year, month, day))
          const items = commitmentsByDate.get(dateStr) ?? []
          const isToday = dateStr === today
          const isSelected = selectedDate === dateStr
          const maxDots = compact ? 2 : 3

          return (
            <button
              key={dateStr}
              type="button"
              onClick={(event) => {
                if (compact) return
                event.stopPropagation()
                onSelectDate?.(isSelected ? null : dateStr)
              }}
              className={cn(
                "relative flex flex-col items-center justify-center rounded-md transition-colors",
                compact ? "h-7" : "h-9",
                isSelected
                  ? "bg-indigo-50 ring-1 ring-indigo-200"
                  : "hover:bg-slate-50",
                isToday && !isSelected && "bg-slate-100"
              )}
            >
              <span
                className={cn(
                  "text-[10px] tabular-nums",
                  isToday ? "font-bold text-indigo-600" : "text-slate-600"
                )}
              >
                {day}
              </span>
              {items.length > 0 && (
                <span className="flex items-center gap-0.5 mt-0.5">
                  {items.slice(0, maxDots).map((commitment) => (
                    <span
                      key={commitment.id}
                      className={cn(
                        "size-1 rounded-full",
                        semaforoClasses(getRecurringSemaforoColor(commitment, today)).dot
                      )}
                    />
                  ))}
                  {items.length > maxDots && (
                    <span className="text-[7px] text-slate-400">
                      +{items.length - maxDots}
                    </span>
                  )}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
