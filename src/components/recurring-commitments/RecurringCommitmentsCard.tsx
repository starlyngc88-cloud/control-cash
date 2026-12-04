"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import {
  ArrowRight,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
} from "lucide-react"

import { useLanguage } from "@/i18n/useLanguage"
import { friendlyError } from "@/lib/errors"
import {
  daysUntil,
  formatRecurringDate,
  getRecurringSemaforoColor,
  monthlySavingTarget,
  semaforoClasses,
} from "@/lib/recurring"
import { getRecurringCommitments } from "@/lib/recurring-db"
import { cn, todayString } from "@/lib/utils"
import type { RecurringCommitment } from "@/types"

const HORIZON_DAYS = 90

export function RecurringCommitmentsCard() {
  const { t, fmt } = useLanguage()
  const dict = t.recurringCommitments

  const [commitments, setCommitments] = useState<RecurringCommitment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const scrollRef = useRef<HTMLDivElement>(null)

  const today = todayString()

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const rows = await getRecurringCommitments()
        if (active) setCommitments(rows)
      } catch (err) {
        if (active) setError(friendlyError(err))
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  const activeCommitments = useMemo(
    () => commitments.filter((commitment) => commitment.status === "active"),
    [commitments]
  )

  const monthlyTotal = useMemo(
    () =>
      activeCommitments.reduce(
        (sum, commitment) => sum + monthlySavingTarget(commitment, today),
        0
      ),
    [activeCommitments, today]
  )

  const dueSoon = useMemo(
    () =>
      [...activeCommitments]
        .filter((commitment) => daysUntil(commitment.next_due_date, today) <= HORIZON_DAYS)
        .sort((a, b) => a.next_due_date.localeCompare(b.next_due_date)),
    [activeCommitments, today]
  )

  const scroll = (direction: number) => {
    const el = scrollRef.current
    if (!el) return
    el.scrollBy({ left: direction * el.clientWidth * 0.9, behavior: "smooth" })
  }

  const legend = [
    { key: "red" as const, label: dict.urgent },
    { key: "yellow" as const, label: dict.upcoming },
    { key: "green" as const, label: dict.onTrack },
  ]

  return (
    <div className="bg-white rounded-xl border border-slate-100 shadow-sm">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <span className="p-1.5 bg-indigo-50 rounded-lg text-indigo-600">
            <CalendarClock className="size-4" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-slate-800">
              {dict.dashboardTitle}
            </h3>
            <p className="text-[10px] text-slate-500">{dict.subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => scroll(-1)}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            aria-label="Anterior"
          >
            <ChevronLeft className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => scroll(1)}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            aria-label="Siguiente"
          >
            <ChevronRight className="size-3.5" />
          </button>
          <Link
            href="/gastos-futuros/recurrentes"
            className="flex items-center gap-1 ml-1 text-[10px] font-medium text-indigo-600 hover:underline"
          >
            {dict.viewAll}
            <ArrowRight className="size-3" />
          </Link>
        </div>
      </div>

      {loading ? (
        <p className="p-4 text-xs text-slate-500">{t.common.loading}</p>
      ) : error ? (
        <p className="p-4 text-xs text-rose-600">{error}</p>
      ) : commitments.length === 0 ? (
        <p className="p-4 text-xs text-slate-500">{dict.dashboardEmpty}</p>
      ) : (
        <div className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <p className="text-[10px] font-medium text-slate-500">
                {dict.totalMonthly}
              </p>
              <p className="text-base font-bold text-indigo-600 tabular-nums">
                {fmt(monthlyTotal)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {legend.map((item) => {
                const classes = semaforoClasses(item.key)
                return (
                  <span key={item.key} className="flex items-center gap-1">
                    <span className={cn("size-1.5 rounded-full", classes.dot)} />
                    <span className="text-[9px] font-medium text-slate-500">
                      {item.label}
                    </span>
                  </span>
                )
              })}
            </div>
          </div>

          {dueSoon.length === 0 ? (
            <p className="py-3 text-center text-xs text-slate-500">
              {dict.dashboardEmpty}
            </p>
          ) : (
            <div
              ref={scrollRef}
              className="flex gap-2 overflow-x-auto snap-x snap-mandatory pb-2 custom-scrollbar"
            >
              {dueSoon.map((commitment) => {
                const classes = semaforoClasses(
                  getRecurringSemaforoColor(commitment, today)
                )
                const days = daysUntil(commitment.next_due_date, today)
                const monthly = monthlySavingTarget(commitment, today)

                return (
                  <div
                    key={commitment.id}
                    className={cn(
                      "snap-start shrink-0 w-full sm:w-[calc((100%-1rem)/3)] rounded-xl border border-slate-100 border-l-4 bg-white p-3 shadow-sm",
                      classes.border
                    )}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <p className="text-[11px] font-semibold text-slate-900 truncate">
                        {commitment.name}
                      </p>
                      <span
                        className={cn("size-1.5 rounded-full shrink-0", classes.dot)}
                      />
                    </div>

                    <p className="mt-1 text-[9px] text-slate-500 truncate">
                      {formatRecurringDate(commitment.next_due_date)}
                    </p>

                    <p className={cn("text-[9px] font-medium", classes.text)}>
                      {days === 0
                        ? "Vence hoy"
                        : days > 0
                          ? `En ${days} días`
                          : `Vencido hace ${Math.abs(days)} días`}
                    </p>

                    <div className="mt-1 flex items-center justify-between gap-1">
                      <span className="text-[8px] text-slate-400 truncate">
                        {dict.monthlySaving}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-700 tabular-nums shrink-0">
                        {fmt(monthly)}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
