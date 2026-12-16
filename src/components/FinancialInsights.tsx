"use client"

import { useState } from "react"
import {
  type FinancialInsight,
  type ChronicOverspendCategory,
  type AntExpensesInsight,
} from "@/lib/db"
import { useLanguage } from "@/i18n/useLanguage"
import { TrendingDown, PiggyBank, AlertTriangle, ChevronLeft, ChevronRight, Coffee } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"

export function InsightCard({ insight, fmt }: { insight: FinancialInsight; fmt: (n: number) => string }) {
  if (insight.type === "income_drop") {
    return (
      <div className="bg-white rounded-xl p-3 border border-slate-100 shadow-sm flex items-start gap-3">
        <div className="p-1.5 bg-rose-50 rounded-lg text-rose-600 shrink-0">
          <TrendingDown className="size-4" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-medium text-rose-600">Ingresos bajaron</p>
          <p className="text-xs font-semibold text-slate-800">
            Ingresaste {fmt(insight.currentAmount)} este mes, menos que los {fmt(insight.previousAmount)} del mes pasado
          </p>
          <span className="inline-block text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-rose-50 text-rose-600 mt-1">
            -{insight.dropPercent}% menos
          </span>
        </div>
      </div>
    )
  }

  if (insight.type === "low_savings_rate") {
    return (
      <div className="bg-white rounded-xl p-3 border border-slate-100 shadow-sm flex items-start gap-3">
        <div className="p-1.5 bg-amber-50 rounded-lg text-amber-600 shrink-0">
          <PiggyBank className="size-4" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-medium text-amber-600">Ahorro bajo</p>
          <p className="text-xs font-semibold text-slate-800">
            Solo ahorrás el {insight.rate}% de lo que ingresás
          </p>
          <span className="inline-block text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-600 mt-1">
            Ahorraste {fmt(insight.totalDeposits)} de {fmt(insight.totalIncome)} ingresados
          </span>
        </div>
      </div>
    )
  }

  if (insight.type === "chronic_overspend") {
    return <OverspendCarousel categories={insight.categories} fmt={fmt} />
  }

  if (insight.type === "ant_expenses") {
    return <AntExpensesCard insight={insight} fmt={fmt} />
  }

  return null
}

export function AntExpensesDetail({ insight, fmt }: { insight: AntExpensesInsight; fmt: (n: number) => string }) {
  const { t } = useLanguage()
  const labels = t.dashboard

  const change = insight.changePercent
  const trendText =
    change === null
      ? labels.antFirstTime
      : change > 0
        ? `▲ ${labels.antUp} ${change}% ${labels.antVsPreviousMonth}`
        : change < 0
          ? `▼ ${labels.antDown} ${Math.abs(change)}% ${labels.antVsPreviousMonth}`
          : labels.antSame
  const trendClass =
    change === null
      ? "bg-slate-50 text-slate-500"
      : change > 0
        ? "bg-rose-50 text-rose-600"
        : change < 0
          ? "bg-emerald-50 text-emerald-600"
          : "bg-slate-50 text-slate-500"

  return (
    <div className="space-y-3">
      <p className="text-xs font-semibold text-slate-800">
        {labels.antSummaryPrefix} {fmt(insight.total)} {labels.antIn} {insight.count} {labels.antPurchases} (
        {labels.antAverageLabel} {fmt(insight.average)})
      </p>
      {insight.topLabel && (
        <p className="text-[10px] text-slate-500">
          {labels.antMostFrequent} <strong className="text-slate-700">{insight.topLabel}</strong> ({insight.topCount}{" "}
          {labels.antTimes}, {fmt(insight.topTotal)})
        </p>
      )}

      <div className="flex flex-wrap gap-1.5">
        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">
          {labels.antThresholdLabel}: {fmt(insight.threshold)}
        </span>
        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
          {labels.antShareLabel}: {insight.sharePercent}%
        </span>
        <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${trendClass}`}>{trendText}</span>
      </div>

      {insight.groups.length === 0 ? (
        <p className="text-xs text-slate-500">{labels.antEmpty}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-100">
            <thead>
              <tr>
                <th className="px-2 py-1.5 text-left text-[9px] font-semibold text-slate-500 uppercase tracking-wider">
                  {labels.antConcept}
                </th>
                <th className="px-2 py-1.5 text-right text-[9px] font-semibold text-slate-500 uppercase tracking-wider">
                  {labels.antCountLabel}
                </th>
                <th className="px-2 py-1.5 text-right text-[9px] font-semibold text-slate-500 uppercase tracking-wider">
                  {labels.antTotalLabel}
                </th>
                <th className="px-2 py-1.5 text-right text-[9px] font-semibold text-slate-500 uppercase tracking-wider">
                  {labels.antAverageShort}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {insight.groups.map((group) => (
                <tr key={group.label}>
                  <td className="px-2 py-1.5 text-[11px] font-medium text-slate-700 max-w-[260px] truncate">
                    {group.label}
                  </td>
                  <td className="px-2 py-1.5 text-right text-[11px] text-slate-600 tabular-nums">{group.count}</td>
                  <td className="px-2 py-1.5 text-right text-[11px] font-semibold text-slate-800 tabular-nums">
                    {fmt(group.total)}
                  </td>
                  <td className="px-2 py-1.5 text-right text-[11px] text-slate-500 tabular-nums">
                    {fmt(group.average)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function AntExpensesCard({ insight, fmt }: { insight: AntExpensesInsight; fmt: (n: number) => string }) {
  const { t } = useLanguage()
  const labels = t.dashboard
  const [open, setOpen] = useState(false)

  const change = insight.changePercent
  const trendText =
    change === null
      ? labels.antFirstTime
      : change > 0
        ? `▲ ${labels.antUp} ${change}% ${labels.antVsPreviousMonth}`
        : change < 0
          ? `▼ ${labels.antDown} ${Math.abs(change)}% ${labels.antVsPreviousMonth}`
          : labels.antSame
  const trendClass =
    change === null
      ? "bg-slate-50 text-slate-500"
      : change > 0
        ? "bg-rose-50 text-rose-600"
        : change < 0
          ? "bg-emerald-50 text-emerald-600"
          : "bg-slate-50 text-slate-500"

  return (
    <>
      <div className="bg-white rounded-xl p-3 border border-slate-100 shadow-sm flex items-start gap-3">
        <div className="p-1.5 bg-amber-50 rounded-lg text-amber-600 shrink-0">
          <Coffee className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-medium text-amber-600">{labels.antTitle}</p>
          <p className="text-xs font-semibold text-slate-800">
            {labels.antSummaryPrefix} {fmt(insight.total)} {labels.antIn} {insight.count} {labels.antPurchases} (
            {labels.antAverageLabel} {fmt(insight.average)})
          </p>
          {insight.topLabel && (
            <p className="text-[10px] text-slate-500 mt-0.5">
              {labels.antMostFrequent} <strong className="text-slate-700">{insight.topLabel}</strong> ({insight.topCount}{" "}
              {labels.antTimes}, {fmt(insight.topTotal)})
            </p>
          )}
          <div className="flex items-center gap-1.5 flex-wrap mt-1">
            <span className={`inline-block text-[9px] font-medium px-1.5 py-0.5 rounded-full ${trendClass}`}>
              {trendText}
            </span>
            <span className="inline-block text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-600">
              {insight.sharePercent}% {labels.antOfMonthlySpend}
            </span>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="text-[9px] font-semibold text-indigo-600 hover:underline"
            >
              {labels.antViewDetail}
            </button>
          </div>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{labels.antDetailTitle}</DialogTitle>
          </DialogHeader>
          <AntExpensesDetail insight={insight} fmt={fmt} />
        </DialogContent>
      </Dialog>
    </>
  )
}

function OverspendCarousel({ categories, fmt }: { categories: ChronicOverspendCategory[]; fmt: (n: number) => string }) {
  const [current, setCurrent] = useState(0)

  const prev = () => setCurrent((c) => (c - 1 + categories.length) % categories.length)
  const next = () => setCurrent((c) => (c + 1) % categories.length)
  const cat = categories[current]

  return (
    <div className="bg-white rounded-xl p-3 border border-slate-100 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="p-1.5 bg-red-50 rounded-lg text-red-600 shrink-0">
          <AlertTriangle className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-medium text-red-600">Presupuesto superado</p>
          <p className="text-xs font-semibold text-slate-800">
            La categoría <strong>{cat.categoryName}</strong> se pasó {fmt(cat.currentExcess)} este mes ({fmt(cat.currentExcess + cat.budgeted)} de {fmt(cat.budgeted)})
          </p>
          <div className="flex items-center gap-2 mt-1">
            <span className={`inline-block text-[9px] font-medium px-1.5 py-0.5 rounded-full ${cat.previousExcess === null ? "bg-slate-50 text-slate-500" : cat.currentExcess > cat.previousExcess ? "bg-red-50 text-red-600" : cat.currentExcess < cat.previousExcess ? "bg-amber-50 text-amber-600" : "bg-slate-50 text-slate-500"}`}>
              {cat.previousExcess === null
                ? "Primera vez que se pasa"
                : cat.currentExcess > cat.previousExcess
                  ? `▲ Empeoró vs mes anterior (+${fmt(cat.currentExcess - cat.previousExcess)})`
                  : cat.currentExcess < cat.previousExcess
                    ? `▼ Se pasó menos que el mes anterior (-${fmt(cat.previousExcess - cat.currentExcess)})`
                    : "Igual que el mes pasado"}
            </span>
          </div>
        </div>
        {categories.length > 1 && (
          <div className="flex items-center gap-1 shrink-0">
            <button onClick={prev} className="p-0.5 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors">
              <ChevronLeft className="size-3.5" />
            </button>
            <span className="text-[9px] text-slate-400 tabular-nums">{current + 1}/{categories.length}</span>
            <button onClick={next} className="p-0.5 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors">
              <ChevronRight className="size-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
