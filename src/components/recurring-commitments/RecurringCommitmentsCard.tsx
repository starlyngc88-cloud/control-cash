"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import {
  ArrowRight,
  CalendarClock,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Info,
} from "lucide-react"

import { useLanguage } from "@/i18n/useLanguage"
import { friendlyError } from "@/lib/errors"
import {
  contributionPerPeriod,
  daysUntil,
  formatRecurringDate,
  getRecurringSemaforoColor,
  monthlyProvision,
  semaforoClasses,
} from "@/lib/recurring"
import { getRecurringCommitments } from "@/lib/recurring-db"
import { cn, todayString } from "@/lib/utils"
import type { RecurringCommitment } from "@/types"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

const HORIZON_DAYS = 90

export function RecurringCommitmentsCard() {
  const { t, fmt } = useLanguage()
  const dict = t.recurringCommitments

  const [commitments, setCommitments] = useState<RecurringCommitment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [openOthers, setOpenOthers] = useState(false)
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
        (sum, commitment) => sum + monthlyProvision(commitment, today),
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

  const dueSoonIds = useMemo(() => new Set(dueSoon.map((c) => c.id)), [dueSoon])
  const othersActive = useMemo(
    () => activeCommitments.filter((c) => !dueSoonIds.has(c.id)),
    [activeCommitments, dueSoonIds]
  )
  const othersTotal = useMemo(
    () => othersActive.reduce((sum, c) => sum + monthlyProvision(c, today), 0),
    [othersActive, today]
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
                {dict.provisionThisMonth}
                <span className="ml-1 text-slate-400">({activeCommitments.length} {dict.provisionThisMonthCount})</span>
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

          {dueSoon.length === 0 && othersActive.length === 0 ? (
            <p className="py-3 text-center text-xs text-slate-500">
              {dict.dashboardEmpty}
            </p>
          ) : (
            <>
              {dueSoon.length > 0 && (
                <div
                  ref={scrollRef}
                  className="flex gap-2 overflow-x-auto snap-x snap-mandatory pb-2 custom-scrollbar"
                >
                  {dueSoon.map((commitment) => {
                    const classes = semaforoClasses(
                      getRecurringSemaforoColor(commitment, today)
                    )
                    const days = daysUntil(commitment.next_due_date, today)
                    const provision = monthlyProvision(commitment, today)
                    const perPeriod = contributionPerPeriod(commitment, today)
                    const freq = commitment.contribution_frequency ?? "monthly"
                    const periodLabel =
                      freq === "weekly"
                        ? dict.contributionWeekly
                        : freq === "biweekly"
                          ? dict.contributionBiweekly
                          : dict.monthlySaving
                    const target = Number(commitment.target_amount)
                    const saved = Number(commitment.saved_amount)
                    const missing = Math.max(0, target - saved)
                    const expanded = expandedId === commitment.id

                    return (
                      <button
                        type="button"
                        key={commitment.id}
                        onClick={() => setExpandedId(expanded ? null : commitment.id)}
                        className={cn(
                          "text-left snap-start shrink-0 w-full sm:w-[calc((100%-1rem)/3)] rounded-xl border border-slate-100 border-l-4 bg-white p-3 shadow-sm transition-colors hover:bg-slate-50",
                          classes.border
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <p className="text-[11px] font-semibold text-slate-900 truncate">
                            {commitment.name}
                          </p>
                          <span className="flex items-center gap-1 shrink-0">
                            <span className={cn("size-1.5 rounded-full", classes.dot)} />
                            <ChevronDown className={cn("size-3 text-slate-400 transition-transform", expanded && "rotate-180")} />
                          </span>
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

                        <div className="mt-1.5 flex items-center justify-between gap-1">
                          <span className="text-[8px] text-slate-400 truncate">
                            {dict.provisionThisMonth}
                          </span>
                          <span className="text-[10px] font-semibold text-indigo-600 tabular-nums shrink-0">
                            {fmt(provision)}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-1">
                          <span className="text-[8px] text-slate-400 truncate">
                            {dict.missingAmount}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-700 tabular-nums shrink-0">
                            {fmt(missing)}
                          </span>
                        </div>

                        {expanded && (
                          <div className="mt-2 pt-2 border-t border-slate-100 space-y-1">
                            <div className="flex items-center justify-between gap-1 text-[9px]">
                              <span className="text-slate-400">{dict.savedOf}</span>
                              <span className="text-slate-700 tabular-nums">{fmt(saved)} / {fmt(target)}</span>
                            </div>
                            <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={cn("h-full rounded-full", saved >= target ? "bg-emerald-500" : "bg-indigo-500")}
                                style={{ width: `${target > 0 ? Math.min(100, (saved / target) * 100) : 0}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between gap-1 text-[9px]">
                              <span className="text-slate-400">{periodLabel}</span>
                              <span className="text-slate-600 tabular-nums">{fmt(perPeriod)}</span>
                            </div>
                          </div>
                        )}
                      </button>
                    )
                  })}
                </div>
              )}

              {othersActive.length > 0 && (
                <div className="mt-2 flex items-center gap-1.5 text-[10px] text-slate-500">
                  <span>
                    +{othersActive.length} {dict.moreActive} · {dict.contributeThisMonth}{" "}
                    <span className="font-semibold text-indigo-600 tabular-nums">{fmt(othersTotal)}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setOpenOthers(true)}
                    className="inline-flex items-center justify-center size-5 rounded-full bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition-colors shrink-0"
                    aria-label={dict.othersTitle}
                    title={dict.othersTitle}
                  >
                    <Info className="size-3" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      <Dialog open={openOthers} onOpenChange={setOpenOthers}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{dict.othersTitle}</DialogTitle>
            <p className="text-xs text-slate-500 mt-1">{dict.othersSubtitle}</p>
          </DialogHeader>

          <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
            {othersActive
              .slice()
              .sort((a, b) => a.next_due_date.localeCompare(b.next_due_date))
              .map((commitment) => {
                const classes = semaforoClasses(getRecurringSemaforoColor(commitment, today))
                const target = Number(commitment.target_amount)
                const saved = Number(commitment.saved_amount)
                const missing = Math.max(0, target - saved)
                const provision = monthlyProvision(commitment, today)
                return (
                  <div key={commitment.id} className={cn("rounded-lg border border-slate-100 border-l-4 p-3 bg-white", classes.border)}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate">{commitment.name}</p>
                        <p className="text-[10px] text-slate-500">{formatRecurringDate(commitment.next_due_date)}</p>
                      </div>
                      <span className={cn("size-2 rounded-full shrink-0 mt-1", classes.dot)} />
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2 text-[10px]">
                      <div>
                        <p className="text-slate-400">{dict.provisionThisMonth}</p>
                        <p className="font-semibold text-indigo-600 tabular-nums">{fmt(provision)}</p>
                      </div>
                      <div>
                        <p className="text-slate-400">{dict.missingAmount}</p>
                        <p className="font-semibold text-slate-700 tabular-nums">{fmt(missing)}</p>
                      </div>
                      <div>
                        <p className="text-slate-400">{dict.savedOf}</p>
                        <p className="font-semibold text-slate-700 tabular-nums">{fmt(saved)} / {fmt(target)}</p>
                      </div>
                    </div>
                  </div>
                )
              })}
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
            <span className="text-slate-500">{dict.contributeThisMonth}</span>
            <span className="font-bold text-indigo-600 tabular-nums">{fmt(othersTotal)}</span>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
