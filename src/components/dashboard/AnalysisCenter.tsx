"use client"

import { useState, type ReactNode } from "react"
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  CalendarRange,
  CheckCircle2,
  ClipboardList,
  Coffee,
  Lightbulb,
  LineChart,
  Minus,
  Target,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from "lucide-react"
import type { AntExpensesInsight, FinancialInsight } from "@/lib/db"
import type { AnalysisDashboard, BudgetRealItem, KpiDelta } from "@/lib/analysis"
import { useLanguage } from "@/i18n/useLanguage"
import { cn } from "@/lib/utils"
import { AntExpensesDetail, InsightCard } from "@/components/FinancialInsights"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"

type InsightKey = "today" | "ant" | "budget" | "projection" | "patterns" | "comparison" | "trends"
type Tone = "danger" | "warning" | "ok" | "neutral"

type MenuItem = {
  key: InsightKey
  label: string
  subtitle: string
  icon: LucideIcon
  badge?: string
  tone: Tone
}

const dotTone: Record<Tone, string> = {
  danger: "bg-rose-500",
  warning: "bg-amber-500",
  ok: "bg-emerald-500",
  neutral: "bg-slate-300",
}

const pillTone: Record<Tone, string> = {
  danger: "bg-rose-50 text-rose-600",
  warning: "bg-amber-50 text-amber-600",
  ok: "bg-emerald-50 text-emerald-600",
  neutral: "bg-slate-100 text-slate-500",
}

function DeltaBadge({
  delta,
  goodWhenUp,
  previousLabel,
  noPreviousLabel,
}: {
  delta: KpiDelta
  goodWhenUp: boolean
  previousLabel: string
  noPreviousLabel: string
}) {
  if (delta.previous === null) {
    return (
      <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-slate-50 text-slate-500">
        {noPreviousLabel}
      </span>
    )
  }
  if (delta.changePercent === null) {
    return (
      <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-slate-50 text-slate-500">
        {previousLabel}
      </span>
    )
  }
  if (delta.changePercent === 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-slate-50 text-slate-500">
        <Minus className="size-2.5" /> 0% {previousLabel}
      </span>
    )
  }
  const up = delta.changePercent > 0
  const good = up === goodWhenUp
  const Icon = up ? ArrowUpRight : ArrowDownRight
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 text-[9px] font-medium px-1.5 py-0.5 rounded-full",
        good ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
      )}
    >
      <Icon className="size-2.5" />
      {up ? "+" : "-"}
      {Math.abs(delta.changePercent)}% {previousLabel}
    </span>
  )
}

function budgetBarColor(status: BudgetRealItem["status"]): string {
  if (status === "over") return "bg-rose-500"
  if (status === "warning") return "bg-amber-500"
  return "bg-emerald-500"
}

export function AnalysisCenter({
  analysis,
  analysisLoading,
  insights,
  insightsLoading,
  trends,
}: {
  analysis: AnalysisDashboard | null
  analysisLoading: boolean
  insights: FinancialInsight[]
  insightsLoading: boolean
  trends: ReactNode
}) {
  const { t, fmt } = useLanguage()
  const d = t.dashboard
  const [selected, setSelected] = useState<InsightKey>("today")
  const [budgetOpen, setBudgetOpen] = useState(false)

  const antInsight = insights.find((insight): insight is AntExpensesInsight => insight.type === "ant_expenses")
  const criticalBudget = analysis?.budgetVsReal.filter((item) => item.status !== "ok").length ?? 0
  const overBudget = analysis?.budgetVsReal.filter((item) => item.status === "over").length ?? 0
  const projection = analysis?.projection ?? null
  const projectionBad =
    projection?.difference !== null && projection?.difference !== undefined && projection.difference > 0

  const menu: MenuItem[] = [
    {
      key: "today",
      label: d.insightToday,
      subtitle: d.insightTodaySubtitle,
      icon: Bell,
      badge: insights.length > 0 ? String(insights.length) : undefined,
      tone: insights.length > 0 ? "danger" : "ok",
    },
    {
      key: "ant",
      label: d.antTitle,
      subtitle: d.insightAntSubtitle,
      icon: Coffee,
      badge: antInsight ? `${antInsight.sharePercent}%` : undefined,
      tone: antInsight ? "warning" : "neutral",
    },
    {
      key: "budget",
      label: d.budgetVsRealTitle,
      subtitle: d.insightBudgetSubtitle,
      icon: ClipboardList,
      badge: criticalBudget > 0 ? String(criticalBudget) : undefined,
      tone: overBudget > 0 ? "danger" : criticalBudget > 0 ? "warning" : analysis && analysis.budgetVsReal.length > 0 ? "ok" : "neutral",
    },
    {
      key: "projection",
      label: d.projectionTitle,
      subtitle: d.projectionSubtitle,
      icon: CalendarRange,
      badge: projection && projection.difference !== null ? `${projection.differencePercent ?? 0}%` : undefined,
      tone: projection && projection.difference !== null ? (projection.difference > 0 ? "danger" : "ok") : "neutral",
    },
    {
      key: "patterns",
      label: d.dailySpendTitle,
      subtitle: d.insightPatternsSubtitle,
      icon: BarChart3,
      tone: "neutral",
    },
    {
      key: "comparison",
      label: d.insightComparison,
      subtitle: d.insightComparisonSubtitle,
      icon: TrendingUp,
      tone: "neutral",
    },
    {
      key: "trends",
      label: d.insightTrends,
      subtitle: d.insightTrendsSubtitle,
      icon: LineChart,
      tone: "neutral",
    },
  ]

  const activeItem = menu.find((item) => item.key === selected) ?? menu[0]
  const isLoading =
    selected === "today" ? insightsLoading : selected === "trends" ? false : analysisLoading

  const renderBudgetRow = (item: BudgetRealItem) => (
    <div key={item.id}>
      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="text-xs font-medium text-slate-700 truncate">{item.name}</span>
        <span className="text-[10px] text-slate-500 tabular-nums shrink-0">
          {fmt(item.spent)} / {fmt(item.budgeted)} ·{" "}
          <strong
            className={
              item.status === "over"
                ? "text-rose-600"
                : item.status === "warning"
                  ? "text-amber-600"
                  : "text-emerald-600"
            }
          >
            {item.percent}%
          </strong>
        </span>
      </div>
      <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
        <div
          className={`h-1.5 rounded-full ${budgetBarColor(item.status)}`}
          style={{ width: `${Math.min(100, item.percent)}%` }}
        />
      </div>
      <p className="text-[9px] text-slate-400 mt-0.5 tabular-nums">
        {item.status === "over"
          ? `${d.budgetOver}: ${fmt(Math.abs(item.remaining))}`
          : `${d.budgetRemaining}: ${fmt(item.remaining)}`}
      </p>
    </div>
  )

  let content: ReactNode = null
  let actionText: string | null = null

  if (isLoading) {
    content = (
      <div className="space-y-3">
        <div className="h-16 rounded-xl bg-slate-50 animate-pulse" />
        <div className="h-40 rounded-xl bg-slate-50 animate-pulse" />
      </div>
    )
  } else if (selected === "today") {
    if (insights.length === 0) {
      content = (
        <div className="bg-slate-50/60 rounded-xl p-4 border border-slate-100 flex items-start gap-3">
          <div className="p-2 bg-emerald-50 rounded-lg text-emerald-600 shrink-0">
            <CheckCircle2 className="size-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-800">{d.alertsAllOk}</p>
            {projection?.safeDailySpend != null && (
              <p className="text-xs text-slate-600 mt-1">
                {d.projectionSafeDaily}:{" "}
                <strong className="text-emerald-600">{fmt(projection.safeDailySpend)}</strong>{" "}
                {d.projectionSafeDailyHint}
              </p>
            )}
          </div>
        </div>
      )
    } else {
      content = (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {insights.map((insight, i) => (
            <InsightCard key={`${insight.type}-${i}`} insight={insight} fmt={fmt} />
          ))}
        </div>
      )
    }
  } else if (selected === "ant") {
    if (!antInsight) {
      content = <p className="text-xs text-slate-400 py-6 text-center">{d.insightAntEmpty}</p>
    } else {
      content = (
        <div className="bg-slate-50/60 rounded-xl p-3 border border-slate-100">
          <AntExpensesDetail insight={antInsight} fmt={fmt} />
        </div>
      )
      actionText = d.antAction
    }
  } else if (selected === "budget") {
    if (!analysis || analysis.budgetVsReal.length === 0) {
      content = <p className="text-xs text-slate-400 py-6 text-center">{d.budgetNoCategories}</p>
    } else {
      const top = analysis.budgetVsReal.slice(0, 5)
      content = (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className={cn("text-xs font-semibold", criticalBudget > 0 ? "text-amber-700" : "text-emerald-700")}>
              {criticalBudget > 0 ? d.budgetVerdict : d.budgetAllGood}
            </p>
            {analysis.budgetVsReal.length > 5 && (
              <button
                type="button"
                onClick={() => setBudgetOpen(true)}
                className="text-[10px] font-semibold text-indigo-600 hover:underline"
              >
                {d.alertsViewAll} ({analysis.budgetVsReal.length})
              </button>
            )}
          </div>
          <div className="space-y-3">{top.map(renderBudgetRow)}</div>
        </div>
      )
      if (criticalBudget > 0) actionText = d.budgetAction
      content = (
        <>
          {content}
          <Dialog open={budgetOpen} onOpenChange={setBudgetOpen}>
            <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{d.budgetVsRealTitle}</DialogTitle>
              </DialogHeader>
              <div className="space-y-3">{analysis.budgetVsReal.map(renderBudgetRow)}</div>
            </DialogContent>
          </Dialog>
        </>
      )
    }
  } else if (selected === "projection") {
    if (!projection) {
      content = <p className="text-xs text-slate-400 py-6 text-center">{d.projectionNoBudget}</p>
    } else {
      content = (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] text-slate-500">{d.projectionProjected}</p>
              <p
                className={cn(
                  "text-2xl font-bold tabular-nums",
                  projectionBad ? "text-rose-600" : "text-indigo-600"
                )}
              >
                {fmt(projection.projected)}
              </p>
            </div>
            {projection.difference === null ? (
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-50 text-slate-500">
                {d.projectionNoBudget}
              </span>
            ) : projection.difference > 0 ? (
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-rose-50 text-rose-600">
                {d.projectionOver}: +{fmt(projection.difference)} ({projection.differencePercent}%)
              </span>
            ) : (
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600">
                {d.projectionUnder}: -{fmt(Math.abs(projection.difference))}
              </span>
            )}
          </div>

          {projection.safeDailySpend != null && (
            <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 px-3 py-2.5">
              <p className="text-[10px] font-semibold text-emerald-700 uppercase tracking-wide">
                {d.projectionSafeDaily}
              </p>
              <p className="text-base font-bold text-emerald-700 tabular-nums">
                {fmt(projection.safeDailySpend)}
                <span className="text-[10px] font-medium text-emerald-600 ml-1">{d.projectionSafeDailyHint}</span>
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg bg-slate-50 px-3 py-2">
              <p className="text-[10px] text-slate-500">{d.projectionSpent}</p>
              <p className="font-semibold text-slate-800 tabular-nums">{fmt(projection.spent)}</p>
            </div>
            <div className="rounded-lg bg-slate-50 px-3 py-2">
              <p className="text-[10px] text-slate-500">{d.projectionBudgeted}</p>
              <p className="font-semibold text-slate-800 tabular-nums">
                {projection.budgeted > 0 ? fmt(projection.budgeted) : "—"}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 px-3 py-2">
              <p className="text-[10px] text-slate-500">{d.projectionDailyAvg}</p>
              <p className="font-semibold text-slate-800 tabular-nums">{fmt(projection.dailyAverage)}</p>
            </div>
            <div className="rounded-lg bg-slate-50 px-3 py-2">
              <p className="text-[10px] text-slate-500">
                {projection.daysElapsed} / {projection.daysInMonth} {d.projectionDays}
              </p>
              <div className="mt-1.5 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-1.5 rounded-full bg-indigo-500"
                  style={{ width: `${(projection.daysElapsed / projection.daysInMonth) * 100}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      )
      if (projection.difference !== null) {
        actionText = projectionBad ? d.projectionActionOver : d.projectionActionOk
      }
    }
  } else if (selected === "patterns") {
    const dailySpend = analysis?.dailySpend ?? []
    const maxTotal = dailySpend.reduce((max, point) => Math.max(max, point.total), 0)
    if (!analysis || maxTotal <= 0) {
      content = <p className="text-xs text-slate-400 py-6 text-center">{d.dailyNoData}</p>
    } else {
      content = (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            <span className="text-[9px] font-medium px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600">
              {d.dailySpendAvg}: {fmt(analysis.dailyAverage)}
            </span>
            {analysis.maxDay && (
              <span className="text-[9px] font-medium px-2 py-0.5 rounded-full bg-rose-50 text-rose-600">
                {d.dailySpendMax}: {analysis.maxDay.label} · {fmt(analysis.maxDay.total)}
              </span>
            )}
            <span className="text-[9px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-600">
              {d.dailySpendWeekend}: {fmt(analysis.weekendAverage)}
            </span>
            <span className="text-[9px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600">
              {d.dailySpendWeekday}: {fmt(analysis.weekdayAverage)}
            </span>
          </div>
          <div className="flex items-end gap-[2px] h-28">
            {dailySpend.map((point) => {
              const heightPct = maxTotal > 0 ? (point.total / maxTotal) * 100 : 0
              const isWeekend = [0, 6].includes(new Date(point.date + "T00:00:00").getDay())
              return (
                <div key={point.date} className="flex-1 flex flex-col justify-end h-full">
                  <div
                    className={cn(
                      "w-full rounded-t-sm transition-all",
                      point.total > 0 ? (isWeekend ? "bg-amber-400" : "bg-indigo-500") : "bg-slate-100"
                    )}
                    style={{ height: `${point.total > 0 ? Math.max(3, heightPct) : 1}%` }}
                    title={`${point.date}: ${fmt(point.total)}`}
                  />
                </div>
              )
            })}
          </div>
          <div className="flex gap-[2px]">
            {dailySpend.map((point) => (
              <div key={point.date} className="flex-1 text-center text-[8px] text-slate-400 tabular-nums overflow-hidden">
                {point.day === 1 || point.day % 5 === 0 || point.date === dailySpend[dailySpend.length - 1]?.date
                  ? point.day
                  : ""}
              </div>
            ))}
          </div>
        </div>
      )
      actionText = d.patternsAction
    }
  } else if (selected === "comparison") {
    if (!analysis) {
      content = <p className="text-xs text-slate-400 py-6 text-center">Sin datos para el período seleccionado</p>
    } else {
      const { kpis } = analysis
      const kpiCards = [
        {
          label: d.ingresos,
          value: fmt(kpis.ingresos.value),
          color: "text-emerald-600",
          bg: "bg-emerald-50 text-emerald-600",
          icon: Wallet,
          delta: kpis.ingresos,
          goodWhenUp: true,
        },
        {
          label: d.gastos,
          value: fmt(kpis.gastos.value),
          color: "text-rose-600",
          bg: "bg-rose-50 text-rose-600",
          icon: TrendingUp,
          delta: kpis.gastos,
          goodWhenUp: false,
        },
        {
          label: d.analysisSavings,
          value: fmt(kpis.ahorro.value),
          color: kpis.ahorro.value >= 0 ? "text-indigo-600" : "text-rose-600",
          bg: "bg-indigo-50 text-indigo-600",
          icon: Target,
          delta: kpis.ahorro,
          goodWhenUp: true,
        },
        {
          label: d.analysisSavingsRate,
          value: `${kpis.tasaAhorro.value}%`,
          color: "text-slate-800",
          bg: "bg-slate-100 text-slate-600",
          icon: ArrowUpRight,
          delta: kpis.tasaAhorro,
          goodWhenUp: true,
        },
      ]
      content = (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {kpiCards.map((card) => {
            const Icon = card.icon
            return (
              <div key={card.label} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-medium text-slate-500">{card.label}</p>
                  <div className={cn("p-1.5 rounded-lg", card.bg)}>
                    <Icon className="size-3.5" />
                  </div>
                </div>
                <p className={cn("text-base font-bold mt-1 tabular-nums", card.color)}>{card.value}</p>
                <div className="mt-1.5">
                  <DeltaBadge
                    delta={card.delta}
                    goodWhenUp={card.goodWhenUp}
                    previousLabel={d.analysisVsPrevious}
                    noPreviousLabel={d.analysisNoPrevious}
                  />
                </div>
              </div>
            )
          })}
        </div>
      )
      actionText = d.comparisonAction
    }
  } else if (selected === "trends") {
    content = trends
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_260px] gap-4 items-start">
      <div className="bg-white rounded-xl p-4 border border-slate-100 shadow-sm">
        <div className="mb-3">
          <h2 className="text-sm font-semibold text-slate-800">{activeItem.label}</h2>
          <p className="text-[11px] text-slate-500">{activeItem.subtitle}</p>
        </div>
        {content}
        {actionText && (
          <div className="mt-4 rounded-lg bg-indigo-50/70 border border-indigo-100 px-3 py-2.5 flex items-start gap-2">
            <Lightbulb className="size-4 text-indigo-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-[10px] font-semibold text-indigo-700 uppercase tracking-wide">
                {d.insightActionLabel}
              </p>
              <p className="text-xs text-indigo-900 mt-0.5">{actionText}</p>
            </div>
          </div>
        )}
      </div>

      <aside className="order-first lg:order-last lg:sticky lg:top-4 bg-white rounded-xl p-2 border border-slate-100 shadow-sm">
        <div className="space-y-1">
          {menu.map((item) => {
            const Icon = item.icon
            const active = selected === item.key
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setSelected(item.key)}
                aria-pressed={active}
                className={cn(
                  "w-full text-left flex items-start gap-2.5 rounded-lg px-2.5 py-2 transition-colors",
                  active ? "bg-indigo-50 ring-1 ring-indigo-100" : "hover:bg-slate-50"
                )}
              >
                <div
                  className={cn(
                    "mt-0.5 p-1.5 rounded-md shrink-0",
                    active ? "bg-white text-indigo-600" : "bg-slate-50 text-slate-500"
                  )}
                >
                  <Icon className="size-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "text-[11px] font-semibold truncate",
                        active ? "text-indigo-700" : "text-slate-700"
                      )}
                    >
                      {item.label}
                    </span>
                    {item.badge ? (
                      <span
                        className={cn(
                          "inline-flex items-center justify-center min-w-4 h-4 px-1 rounded-full text-[9px] font-bold tabular-nums shrink-0",
                          pillTone[item.tone]
                        )}
                      >
                        {item.badge}
                      </span>
                    ) : (
                      <span className={cn("size-1.5 rounded-full shrink-0", dotTone[item.tone])} />
                    )}
                  </div>
                  <span className="block text-[9px] text-slate-400 leading-tight mt-0.5">{item.subtitle}</span>
                </div>
              </button>
            )
          })}
        </div>
      </aside>
    </div>
  )
}
