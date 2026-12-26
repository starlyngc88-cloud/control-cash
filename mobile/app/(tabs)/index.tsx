import { useEffect, useState, useCallback, useMemo, useRef, type ReactNode } from "react"
import { View, Text, ScrollView, RefreshControl, ActivityIndicator, useWindowDimensions, TouchableOpacity, Modal, Pressable } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useRouter } from "expo-router"
import { getDashboardData, getCashflowData, getCategoryCashflowData, getMonthlyBudgets, getFinancialInsights, getAnalysisDashboard, autoGranularity, granularityLabel } from "@/services/api"
import { formatCurrency } from "@/utils/format"
import { useMonthFilter } from "@/hooks/useMonthFilter"
import { useRealtimeSubscription } from "@/hooks/useRealtimeSubscription"
import { useLanguage } from "@/i18n"
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  ClipboardList,
  ChevronRight,
  AlertTriangle,
  ListTodo,
  CalendarDays,
  Bell,
  Activity,
  Coffee,
  LineChart as LineChartIcon,
  Settings,
  type LucideIcon,
} from "lucide-react-native"
import type { DashboardData, CashflowPoint, CategoryCashflowItem, FinancialInsight, ChronicOverspendCategory, AntExpensesInsight } from "@/types/database"
import type { AnalysisDashboard } from "@/lib/analysis"
import AnalysisSections from "@/components/AnalysisSections"
import LineChart from "@/components/LineChart"
import DateFilter from "@/components/DateFilter"
import CategoryFilter from "@/components/CategoryFilter"
import WorkspaceSelector from "@/components/WorkspaceSelector"
import RecurringCommitmentsCard from "@/components/recurring/RecurringCommitmentsCard"

const PALETTE = ["#6366f1", "#f43f5e", "#10b981", "#f59e0b", "#0ea5e9", "#a855f7", "#84cc16", "#ec4899", "#14b8a6", "#f97316", "#8b5cf6", "#22c55e"]

type QuickActionKey = "gasto" | "ingreso" | "wallet" | "tarea"

const QUICK_ACTIONS: { key: QuickActionKey; label: string; icon: LucideIcon; color: string; bg: string }[] = [
  { key: "gasto", label: "Gasto", icon: TrendingUp, color: "#e11d48", bg: "#fff1f2" },
  { key: "ingreso", label: "Ingreso", icon: TrendingDown, color: "#059669", bg: "#ecfdf5" },
  { key: "wallet", label: "Wallet", icon: Wallet, color: "#2563eb", bg: "#eff6ff" },
  { key: "tarea", label: "Tarea", icon: ListTodo, color: "#4f46e5", bg: "#eef2ff" },
]

function InsightCard({ children }: { children: ReactNode }) {
  return (
    <View style={{ backgroundColor: "white", borderRadius: 12, padding: 10, borderWidth: 1, borderColor: "#f1f5f9", flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
      {children}
    </View>
  )
}

function EmptyChart({ label }: { label: string }) {
  return (
    <View style={{ height: 170, justifyContent: "center", alignItems: "center" }}>
      <Text style={{ fontSize: 12, color: "#94a3b8" }}>{label}</Text>
    </View>
  )
}

function OverspendCarousel({ categories }: { categories: ChronicOverspendCategory[] }) {
  const [current, setCurrent] = useState(0)
  if (categories.length === 0) return null

  const safeCurrent = Math.min(current, categories.length - 1)
  const cat = categories[safeCurrent]

  return (
    <InsightCard>
      <View style={{ backgroundColor: "#fef2f2", borderRadius: 8, padding: 5 }}>
        <AlertTriangle size={14} color="#dc2626" />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontSize: 10, fontWeight: "500", color: "#dc2626" }}>Presupuesto superado</Text>
        <Text style={{ fontSize: 11, fontWeight: "600", color: "#1e293b" }} numberOfLines={3}>
          La categoría {cat.categoryName} se pasó {formatCurrency(cat.currentExcess)} este mes ({formatCurrency(cat.currentExcess + cat.budgeted)} de {formatCurrency(cat.budgeted)})
        </Text>
        <View style={{ flexDirection: "row", marginTop: 4 }}>
          <View style={{ backgroundColor: cat.previousExcess === null ? "#f8fafc" : cat.currentExcess > cat.previousExcess ? "#fef2f2" : cat.currentExcess < cat.previousExcess ? "#fffbeb" : "#f8fafc", borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2, alignSelf: "flex-start" }}>
            <Text style={{ fontSize: 9, fontWeight: "600", color: cat.previousExcess === null ? "#64748b" : cat.currentExcess > cat.previousExcess ? "#dc2626" : cat.currentExcess < cat.previousExcess ? "#d97706" : "#64748b" }}>
              {cat.previousExcess === null
                ? "Primera vez que se pasa"
                : cat.currentExcess > cat.previousExcess
                  ? `▲ Empeoró vs mes anterior (+${formatCurrency(cat.currentExcess - cat.previousExcess)})`
                  : cat.currentExcess < cat.previousExcess
                    ? `▼ Se pasó menos que el mes anterior (-${formatCurrency(cat.previousExcess - cat.currentExcess)})`
                    : "Igual que el mes pasado"}
            </Text>
          </View>
        </View>
      </View>
      {categories.length > 1 && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "center" }}>
          <TouchableOpacity hitSlop={8} onPress={() => setCurrent((c) => (Math.min(c, categories.length - 1) - 1 + categories.length) % categories.length)}>
            <Text style={{ fontSize: 12, color: "#94a3b8" }}>◀</Text>
          </TouchableOpacity>
          <Text style={{ fontSize: 9, color: "#94a3b8", fontVariant: ["tabular-nums"] }}>{safeCurrent + 1}/{categories.length}</Text>
          <TouchableOpacity hitSlop={8} onPress={() => setCurrent((c) => (Math.min(c, categories.length - 1) + 1) % categories.length)}>
            <Text style={{ fontSize: 12, color: "#94a3b8" }}>▶</Text>
          </TouchableOpacity>
        </View>
      )}
    </InsightCard>
  )
}

function AntExpensesCard({ insight }: { insight: AntExpensesInsight }) {
  const [open, setOpen] = useState(false)
  const insets = useSafeAreaInsets()
  const { dictionary } = useLanguage()
  const d = dictionary.dashboard

  const change = insight.changePercent
  const trendText =
    change === null
      ? d.antFirstTime
      : change > 0
        ? `▲ ${d.antUp} ${change}% ${d.antVsPreviousMonth}`
        : change < 0
          ? `▼ ${d.antDown} ${Math.abs(change)}% ${d.antVsPreviousMonth}`
          : d.antSame
  const trendBg = change === null ? "#f8fafc" : change > 0 ? "#fff1f2" : change < 0 ? "#ecfdf5" : "#f8fafc"
  const trendColor = change === null ? "#64748b" : change > 0 ? "#e11d48" : change < 0 ? "#059669" : "#64748b"

  return (
    <>
      <InsightCard>
        <View style={{ backgroundColor: "#fffbeb", borderRadius: 8, padding: 5 }}>
          <Coffee size={14} color="#d97706" />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontSize: 10, fontWeight: "500", color: "#d97706" }}>{d.antTitle}</Text>
          <Text style={{ fontSize: 11, fontWeight: "600", color: "#1e293b" }} numberOfLines={3}>
            {d.antSummaryPrefix} {formatCurrency(insight.total)} {d.antIn} {insight.count} {d.antPurchases} (
            {d.antAverageLabel} {formatCurrency(insight.average)})
          </Text>
          {insight.topLabel ? (
            <Text style={{ fontSize: 10, color: "#64748b", marginTop: 2 }} numberOfLines={2}>
              {d.antMostFrequent} <Text style={{ fontWeight: "600", color: "#334155" }}>{insight.topLabel}</Text> ({insight.topCount} {d.antTimes}, {formatCurrency(insight.topTotal)})
            </Text>
          ) : null}
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 4, marginTop: 4 }}>
            <View style={{ backgroundColor: trendBg, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2 }}>
              <Text style={{ fontSize: 9, fontWeight: "600", color: trendColor }}>{trendText}</Text>
            </View>
            <View style={{ backgroundColor: "#fffbeb", borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2 }}>
              <Text style={{ fontSize: 9, fontWeight: "600", color: "#b45309" }}>
                {insight.sharePercent}% {d.antOfMonthlySpend}
              </Text>
            </View>
            <TouchableOpacity onPress={() => setOpen(true)} hitSlop={6}>
              <Text style={{ fontSize: 9, fontWeight: "700", color: "#4f46e5" }}>{d.antViewDetail}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </InsightCard>

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <Pressable
          onPress={() => setOpen(false)}
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" }}
        >
          <Pressable
            onPress={() => {}}
            style={{
              backgroundColor: "white",
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              padding: 20,
              paddingBottom: insets.bottom + 20,
              maxHeight: "80%",
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
              <Text style={{ fontSize: 15, fontWeight: "700", color: "#1e293b", flex: 1 }}>{d.antDetailTitle}</Text>
              <TouchableOpacity onPress={() => setOpen(false)} hitSlop={8}>
                <Text style={{ fontSize: 12, fontWeight: "600", color: "#64748b" }}>{d.antClose}</Text>
              </TouchableOpacity>
            </View>
            <Text style={{ fontSize: 11, color: "#64748b", marginBottom: 10 }}>
              {d.antSummaryPrefix} {formatCurrency(insight.total)} {d.antIn} {insight.count} {d.antPurchases}
            </Text>

            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
              <View style={{ backgroundColor: "#fffbeb", borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}>
                <Text style={{ fontSize: 9, fontWeight: "600", color: "#b45309" }}>
                  {d.antThresholdLabel}: {formatCurrency(insight.threshold)}
                </Text>
              </View>
              <View style={{ backgroundColor: "#eef2ff", borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}>
                <Text style={{ fontSize: 9, fontWeight: "600", color: "#4338ca" }}>
                  {d.antShareLabel}: {insight.sharePercent}%
                </Text>
              </View>
              <View style={{ backgroundColor: trendBg, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}>
                <Text style={{ fontSize: 9, fontWeight: "600", color: trendColor }}>{trendText}</Text>
              </View>
            </View>

            {insight.groups.length === 0 ? (
              <Text style={{ fontSize: 11, color: "#94a3b8" }}>{d.antEmpty}</Text>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={{ flexDirection: "row", paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: "#e2e8f0" }}>
                  <Text style={{ flex: 1, fontSize: 9, fontWeight: "700", color: "#94a3b8", textTransform: "uppercase" }}>{d.antConcept}</Text>
                  <Text style={{ width: 42, textAlign: "right", fontSize: 9, fontWeight: "700", color: "#94a3b8", textTransform: "uppercase" }}>{d.antCountLabel}</Text>
                  <Text style={{ width: 86, textAlign: "right", fontSize: 9, fontWeight: "700", color: "#94a3b8", textTransform: "uppercase" }}>{d.antTotalLabel}</Text>
                  <Text style={{ width: 82, textAlign: "right", fontSize: 9, fontWeight: "700", color: "#94a3b8", textTransform: "uppercase" }}>{d.antAverageShort}</Text>
                </View>
                {insight.groups.map((group) => (
                  <View key={group.label} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: "#f1f5f9" }}>
                    <Text style={{ flex: 1, fontSize: 11, fontWeight: "500", color: "#334155", paddingRight: 6 }} numberOfLines={2}>
                      {group.label}
                    </Text>
                    <Text style={{ width: 42, textAlign: "right", fontSize: 10, color: "#64748b" }}>{group.count}</Text>
                    <Text style={{ width: 86, textAlign: "right", fontSize: 10, fontWeight: "600", color: "#0f172a" }}>{formatCurrency(group.total)}</Text>
                    <Text style={{ width: 82, textAlign: "right", fontSize: 10, color: "#64748b" }}>{formatCurrency(group.average)}</Text>
                  </View>
                ))}
              </ScrollView>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </>
  )
}

export default function DashboardScreen() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const { width: screenWidth } = useWindowDimensions()
  const { months, setMonths } = useMonthFilter()
  const { dictionary, currency } = useLanguage()
  const d = dictionary.dashboard
  const [data, setData] = useState<DashboardData | null>(null)
  const [cashflowData, setCashflowData] = useState<CashflowPoint[]>([])
  const [categoryItems, setCategoryItems] = useState<CategoryCashflowItem[]>([])
  const [categoryLabels, setCategoryLabels] = useState<string[]>([])
  const [selectedCategories, setSelectedCategories] = useState<string[] | null>(null)
  const [monthlyBudgetId, setMonthlyBudgetId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [insights, setInsights] = useState<FinancialInsight[]>([])
  const [analysis, setAnalysis] = useState<AnalysisDashboard | null>(null)
  const [alertsOpen, setAlertsOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<"calendar" | "analysis" | "activity">("calendar")
  const navNonceRef = useRef(0)

  const contentWidth = screenWidth - 32
  const kpiWidth = (contentWidth - 8) / 2
  const chartWidth = Math.min(contentWidth - 24, 600)

  const range = useMemo(() => {
    if (months.length === 0) return { startDate: "", endDate: "" }
    const sorted = [...months].sort()
    const first = sorted[0]
    const [y, m] = sorted[sorted.length - 1].split("-").map(Number)
    return { startDate: first + "-01", endDate: new Date(y, m, 0).toISOString().split("T")[0] }
  }, [months])

  const granularity = useMemo(() => autoGranularity(range.startDate, range.endDate), [range])

  const load = useCallback(async () => {
    try {
      setLoadError(null)
      const [dashboard, budgets, cashflow, category, insightsData, analysisData] = await Promise.all([
        getDashboardData(months),
        getMonthlyBudgets(),
        range.startDate ? getCashflowData(range.startDate, range.endDate, granularity) : Promise.resolve([] as CashflowPoint[]),
        range.startDate ? getCategoryCashflowData(range.startDate, range.endDate, granularity) : Promise.resolve({ labels: [], items: [] }),
        getFinancialInsights(currency),
        range.startDate ? getAnalysisDashboard(range.startDate, range.endDate) : Promise.resolve(null),
      ])
      setData(dashboard)
      setCashflowData(cashflow)
      setCategoryItems(category.items)
      setCategoryLabels(category.labels)
      setInsights(insightsData)
      setAnalysis(analysisData)
      if (months.length === 1) {
        const firstDay = months[0] + "-01"
        const mb = budgets.find((b) => b.month === firstDay)
        setMonthlyBudgetId(mb?.id ?? null)
      } else {
        setMonthlyBudgetId(null)
      }
    } catch (error) {
      console.error("[KellyCash][Mobile][Dashboard] load failed", error)
      setLoadError("No se pudieron cargar los resúmenes. Verifica sesión, RLS y variables de Supabase.")
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [months, range, granularity, currency])

  useEffect(() => {
    void (async () => { await load() })()
  }, [load])

  useRealtimeSubscription("expenses", () => load(), () => load(), () => load())
  useRealtimeSubscription("income", () => load(), () => load(), () => load())
  useRealtimeSubscription("savings", () => load(), () => load(), () => load())

  const onRefresh = () => {
    setRefreshing(true)
    load()
  }

  const handleQuickAction = (key: QuickActionKey) => {
    navNonceRef.current += 1
    const t = String(navNonceRef.current)
    if (key === "tarea") {
      router.push({ pathname: "/(tabs)/mis-tareas", params: { accion: "nuevo", t } })
      return
    }
    if (key === "ingreso") {
      router.push({ pathname: "/(tabs)/ingresos", params: { accion: "nuevo", t } })
      return
    }
    if (key === "wallet") {
      router.push({ pathname: "/(tabs)/gastos", params: { accion: "wallet", t } })
      return
    }
    router.push({ pathname: "/(tabs)/gastos", params: { accion: "nuevo", t } })
  }

  const cashflowDatasets = useMemo(() => {
    if (!cashflowData.length) return []
    return [
      {
        label: "Ingresos",
        color: "#10b981",
        fillColor: "rgba(16,185,129,0.06)",
        data: cashflowData.map((p) => ({ label: p.label, value: p.ingresos })),
      },
      {
        label: "Gastos",
        color: "#f43f5e",
        data: cashflowData.map((p) => ({ label: p.label, value: p.gastos })),
        dash: [5, 5],
      },
    ]
  }, [cashflowData])

  const categoryDatasets = useMemo(() => {
    if (!categoryItems.length || !categoryLabels.length) return []
    const showAll = selectedCategories === null
    const visible = categoryItems.filter((item) => showAll || selectedCategories.includes(item.name))
    return visible.map((item, i) => ({
      label: item.name,
      color: PALETTE[i % PALETTE.length],
      data: item.points.map((p) => ({ label: p.label, value: p.gastos })),
    }))
  }, [categoryItems, categoryLabels, selectedCategories])

  const spentPct = data && data.totalBudgeted > 0 ? Math.min(100, (data.totalGastos / data.totalBudgeted) * 100) : 0
  const spentBarColor = spentPct > 100 ? "#f43f5e" : spentPct > 80 ? "#f59e0b" : "#10b981"

  const KPI_CARDS = [
    {
      id: "presupuesto",
      label: d.kpiPresupuesto,
      value: (data?.totalBudgeted ?? 0) - (data?.totalGastosConRubro ?? 0),
      valueColor: "#4f46e5",
      icon: ClipboardList,
      color: "#4f46e5",
      iconBg: "#eef2ff",
      subtitle: `${d.presupuestoInicial}: ${formatCurrency(data?.totalBudgeted ?? 0)}`,
    },
    {
      id: "disponible",
      label: d.kpiDisponible,
      value: (data?.totalIngresos ?? 0) - (data?.totalBudgeted ?? 0) - (data?.totalGastosSinRubro ?? 0),
      valueColor: "#059669",
      icon: TrendingDown,
      color: "#059669",
      iconBg: "#d1fae5",
      subtitle: `${d.ingresoInicial}: ${formatCurrency(data?.totalIngresos ?? 0)}`,
    },
    {
      id: "gastos",
      label: d.gastos,
      value: data?.totalGastos ?? 0,
      valueColor: "#e11d48",
      icon: TrendingUp,
      color: "#e11d48",
      iconBg: "#ffe4e6",
    },
    {
      id: "saldo",
      label: d.kpiSaldoReal,
      value: data?.balance ?? 0,
      valueColor: (data?.balance ?? 0) >= 0 ? "#1e293b" : "#e11d48",
      icon: Wallet,
      color: "#4f46e5",
      iconBg: "#eef2ff",
    },
  ]

  const recentMovements: {
    id: string
    date: string
    amount: number
    description: string | null
    persona: string | null
    tipo: "ingreso" | "gasto"
  }[] = [
    ...(data?.recentIncomes?.map((i) => ({ ...i, persona: i.people?.name ?? null, tipo: "ingreso" as const })) ?? []),
    ...(data?.recentExpenses?.map((e) => ({ ...e, persona: e.people?.name ?? null, tipo: "gasto" as const })) ?? []),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

  const dashboardTabs: { key: "calendar" | "analysis" | "activity"; label: string; icon: LucideIcon; badge?: number }[] = [
    { key: "calendar", label: d.tabCalendar, icon: CalendarDays },
    { key: "analysis", label: d.tabAnalysis, icon: LineChartIcon, badge: insights.length },
    { key: "activity", label: d.tabActivity, icon: Activity },
  ]

  const renderInsight = (insight: FinancialInsight, index: number) => {
    if (insight.type === "income_drop") {
      return (
        <InsightCard key={`insight-${index}`}>
          <View style={{ backgroundColor: "#fff1f2", borderRadius: 8, padding: 5 }}>
            <TrendingDown size={14} color="#e11d48" />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: 10, fontWeight: "500", color: "#e11d48" }}>Ingresos bajaron</Text>
            <Text style={{ fontSize: 11, fontWeight: "600", color: "#1e293b" }} numberOfLines={3}>
              Ingresaste {formatCurrency(insight.currentAmount)} este mes, menos que los {formatCurrency(insight.previousAmount)} del mes pasado
            </Text>
            <View style={{ backgroundColor: "#fff1f2", borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2, alignSelf: "flex-start", marginTop: 4 }}>
              <Text style={{ fontSize: 9, fontWeight: "600", color: "#e11d48" }}>-{insight.dropPercent}% menos</Text>
            </View>
          </View>
        </InsightCard>
      )
    }
    if (insight.type === "low_savings_rate") {
      return (
        <InsightCard key={`insight-${index}`}>
          <View style={{ backgroundColor: "#fffbeb", borderRadius: 8, padding: 5 }}>
            <PiggyBank size={14} color="#d97706" />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: 10, fontWeight: "500", color: "#d97706" }}>Ahorro bajo</Text>
            <Text style={{ fontSize: 11, fontWeight: "600", color: "#1e293b" }} numberOfLines={3}>
              Solo ahorrás el {insight.rate}% de lo que ingresás
            </Text>
            <View style={{ backgroundColor: "#fffbeb", borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2, alignSelf: "flex-start", marginTop: 4 }}>
              <Text style={{ fontSize: 9, fontWeight: "600", color: "#d97706" }}>Ahorraste {formatCurrency(insight.totalDeposits)} de {formatCurrency(insight.totalIncome)} ingresados</Text>
            </View>
          </View>
        </InsightCard>
      )
    }
    if (insight.type === "ant_expenses") {
      return <AntExpensesCard key={`insight-${index}`} insight={insight} />
    }
    return <OverspendCarousel key={`insight-${index}`} categories={insight.categories} />
  }

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: "#f8fafc", justifyContent: "center", alignItems: "center", paddingTop: insets.top }}>
        <ActivityIndicator size="large" color="#4f46e5" />
      </View>
    )
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: "#f8fafc", paddingTop: insets.top + 12 }}
      contentContainerStyle={{ paddingBottom: 24, paddingHorizontal: 16 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#4f46e5" />}
    >
      <View>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12, gap: 10 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <WorkspaceSelector />
          </View>
          <Pressable
            onPress={() => router.push("/(tabs)/ajustes")}
            hitSlop={8}
            accessibilityLabel="Ajustes"
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "#e2e8f0",
            }}
          >
            <Settings size={18} color="#4f46e5" />
          </Pressable>
        </View>

        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <Text style={{ fontSize: 18, fontWeight: "700", color: "#1e293b" }}>{d.resumen}</Text>
          <DateFilter months={months} onChange={setMonths} />
        </View>

        <View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }}>
          {QUICK_ACTIONS.map((action) => {
            const Icon = action.icon
            return (
              <TouchableOpacity
                key={action.key}
                onPress={() => handleQuickAction(action.key)}
                activeOpacity={0.7}
                style={{ flex: 1, minHeight: 56, backgroundColor: "white", borderRadius: 12, borderWidth: 1, borderColor: "#f1f5f9", paddingVertical: 7, alignItems: "center", justifyContent: "center", gap: 3 }}
              >
                <View style={{ width: 26, height: 26, borderRadius: 8, backgroundColor: action.bg, alignItems: "center", justifyContent: "center" }}>
                  <Icon size={14} color={action.color} />
                </View>
                <Text style={{ fontSize: 9, fontWeight: "600", color: "#475569" }}>{action.label}</Text>
              </TouchableOpacity>
            )
          })}
        </View>

        {loadError ? (
          <View style={{ marginBottom: 12, borderWidth: 1, borderColor: "#fecaca", borderRadius: 12, backgroundColor: "#fff1f2", paddingHorizontal: 12, paddingVertical: 10 }}>
            <Text style={{ fontSize: 11, color: "#be123c" }}>{loadError}</Text>
          </View>
        ) : null}

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
          {KPI_CARDS.map((card) => {
            const Icon = card.icon
            return (
              <View
                key={card.id}
                style={{
                  width: kpiWidth,
                  minHeight: 96,
                  backgroundColor: "white",
                  borderRadius: 12,
                  padding: 10,
                  borderWidth: 1,
                  borderColor: "#f1f5f9",
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                  <Text style={{ flex: 1, fontSize: 9, fontWeight: "500", color: "#64748b" }} numberOfLines={1}>{card.label}</Text>
                  <View style={{ padding: 4, borderRadius: 7, backgroundColor: card.iconBg }}>
                    <Icon size={12} color={card.color} />
                  </View>
                </View>
                <Text
                  style={{ marginTop: 4, fontSize: 14, fontWeight: "700", color: card.valueColor }}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.7}
                >
                  {formatCurrency(card.value)}
                </Text>
                {card.subtitle ? (
                  <Text style={{ fontSize: 8, color: "#94a3b8", marginTop: 2 }} numberOfLines={1}>
                    {card.subtitle}
                  </Text>
                ) : null}
                {card.id === "gastos" && data && data.totalBudgeted > 0 && (
                  <View style={{ marginTop: 6, height: 3, borderRadius: 2, backgroundColor: "#f1f5f9", overflow: "hidden" }}>
                    <View style={{ height: 3, borderRadius: 2, backgroundColor: spentBarColor, width: `${spentPct}%` }} />
                  </View>
                )}
                {card.id === "presupuesto" && monthlyBudgetId && (
                  <TouchableOpacity
                    hitSlop={8}
                    onPress={() => router.push({ pathname: "/presupuesto-detalle", params: { id: monthlyBudgetId } })}
                    style={{ marginTop: 6, flexDirection: "row", alignItems: "center", gap: 2 }}
                  >
                    <Text style={{ fontSize: 9, fontWeight: "500", color: "#4f46e5" }}>{d.verDetalle}</Text>
                    <ChevronRight size={10} color="#4f46e5" />
                  </TouchableOpacity>
                )}
              </View>
            )
          })}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginBottom: 12 }}
          contentContainerStyle={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#f1f5f9", padding: 3, borderRadius: 10, borderWidth: 1, borderColor: "#e2e8f0" }}
        >
          {dashboardTabs.map((tab) => {
            const Icon = tab.icon
            const active = activeTab === tab.key
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => setActiveTab(tab.key)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 5,
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 7,
                  backgroundColor: active ? "white" : "transparent",
                  borderWidth: active ? 1 : 0,
                  borderColor: active ? "#e2e8f0" : "transparent",
                }}
              >
                <Icon size={14} color={active ? "#4f46e5" : "#64748b"} />
                <Text style={{ fontSize: 11, fontWeight: "600", color: active ? "#4f46e5" : "#64748b" }}>{tab.label}</Text>
                {tab.badge ? (
                  <View style={{ minWidth: 14, height: 14, paddingHorizontal: 3, borderRadius: 7, backgroundColor: "#f43f5e", alignItems: "center", justifyContent: "center" }}>
                    <Text style={{ fontSize: 8, fontWeight: "700", color: "white" }}>{tab.badge}</Text>
                  </View>
                ) : null}
              </TouchableOpacity>
            )
          })}
        </ScrollView>

        {activeTab === "calendar" && (
          <View style={{ marginBottom: 12 }}>
            <RecurringCommitmentsCard />
          </View>
        )}

        {activeTab === "analysis" && (
          <View style={{ gap: 12, marginBottom: 12 }}>
            <View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <Text style={{ fontSize: 13, fontWeight: "600", color: "#1e293b" }}>{d.alertasFinancieras}</Text>
                {insights.length > 2 ? (
                  <TouchableOpacity hitSlop={8} onPress={() => setAlertsOpen(true)}>
                    <Text style={{ fontSize: 10, fontWeight: "700", color: "#4f46e5" }}>
                      {d.alertsViewAll} ({insights.length})
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              {insights.length === 0 ? (
                <InsightCard>
                  <View style={{ backgroundColor: "#ecfdf5", borderRadius: 8, padding: 5 }}>
                    <Bell size={14} color="#059669" />
                  </View>
                  <View style={{ flex: 1, justifyContent: "center" }}>
                    <Text style={{ fontSize: 11, fontWeight: "500", color: "#475569" }}>{d.alertsAllOk}</Text>
                  </View>
                </InsightCard>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8 }}
                >
                  {insights.map((insight, i) => (
                    <View key={`insight-${i}`} style={{ width: Math.min(contentWidth * 0.86, 360) }}>
                      {renderInsight(insight, i)}
                    </View>
                  ))}
                </ScrollView>
              )}
            </View>

            <AnalysisSections analysis={analysis} />

            <View style={{ backgroundColor: "white", borderRadius: 12, padding: 12, borderWidth: 1, borderColor: "#f1f5f9" }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <Text style={{ fontSize: 13, fontWeight: "600", color: "#1e293b" }}>{d.gastosPorCategoria}</Text>
                <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: "#eef2ff" }}>
                  <Text style={{ fontSize: 9, fontWeight: "600", color: "#4f46e5", textTransform: "uppercase" }}>Vista: {granularityLabel(granularity)}</Text>
                </View>
              </View>

              {categoryItems.length > 0 && (
                <View style={{ alignItems: "flex-end", marginBottom: 8 }}>
                  <CategoryFilter
                    items={categoryItems.map((i) => i.name)}
                    value={selectedCategories}
                    onChange={setSelectedCategories}
                  />
                </View>
              )}

              <View style={{ alignItems: "center" }}>
                {categoryDatasets.length > 0 ? (
                  <>
                    <LineChart datasets={categoryDatasets} width={chartWidth} height={170} showLegend={false} />
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ gap: 12, paddingTop: 10 }}
                      style={{ alignSelf: "stretch" }}
                    >
                      {categoryDatasets.map((ds, i) => (
                        <View key={`${ds.label}-${i}`} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: ds.color }} />
                          <Text style={{ fontSize: 10, color: "#64748b" }} numberOfLines={1}>{ds.label}</Text>
                        </View>
                      ))}
                    </ScrollView>
                  </>
                ) : (
                  <EmptyChart label={d.sinDatosPeriodo} />
                )}
              </View>
            </View>

            <View style={{ backgroundColor: "white", borderRadius: 12, padding: 12, borderWidth: 1, borderColor: "#f1f5f9" }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <Text style={{ fontSize: 13, fontWeight: "600", color: "#1e293b" }}>{d.flujoCaja}</Text>
                <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: "#eef2ff" }}>
                  <Text style={{ fontSize: 9, fontWeight: "600", color: "#4f46e5", textTransform: "uppercase" }}>Vista: {granularityLabel(granularity)}</Text>
                </View>
              </View>
              <View style={{ alignItems: "center" }}>
                {cashflowDatasets.length > 0 ? (
                  <LineChart datasets={cashflowDatasets} width={chartWidth} height={170} />
                ) : (
                  <EmptyChart label={d.sinDatosPeriodo} />
                )}
              </View>
            </View>
          </View>
        )}

        {activeTab === "activity" && (
          <View style={{ marginBottom: 12 }}>
            <Text style={{ fontSize: 13, fontWeight: "600", color: "#334155", marginBottom: 8 }}>{d.ultimosMovimientos}</Text>
            <View style={{ backgroundColor: "white", borderRadius: 12, borderWidth: 1, borderColor: "#f1f5f9", overflow: "hidden" }}>
              {recentMovements.length === 0 ? (
                <View style={{ padding: 16, alignItems: "center" }}>
                  <Text style={{ fontSize: 11, color: "#94a3b8" }}>{d.sinMovimientos}</Text>
                </View>
              ) : (
                recentMovements.slice(0, 8).map((mov) => (
                  <View
                    key={`${mov.tipo}-${mov.id}`}
                    style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: "#f1f5f9" }}
                  >
                    <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: mov.tipo === "ingreso" ? "#d1fae5" : "#ffe4e6", alignItems: "center", justifyContent: "center" }}>
                      {mov.tipo === "ingreso" ? (
                        <TrendingDown size={11} color="#059669" />
                      ) : (
                        <TrendingUp size={11} color="#e11d48" />
                      )}
                    </View>
                    <View style={{ flex: 1, marginLeft: 10, minWidth: 0 }}>
                      <Text style={{ fontSize: 11, fontWeight: "500", color: "#0f172a" }} numberOfLines={1}>
                        {mov.description || "Sin concepto"}
                      </Text>
                      <Text style={{ fontSize: 9, color: "#94a3b8" }} numberOfLines={1}>
                        {new Date(mov.date).toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" })}
                        {mov.persona ? ` · ${mov.persona}` : ""}
                      </Text>
                    </View>
                    <Text
                      style={{ fontSize: 11, fontWeight: "700", color: mov.tipo === "ingreso" ? "#059669" : "#e11d48", marginLeft: 8, flexShrink: 0, maxWidth: "45%" }}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.75}
                    >
                      {mov.tipo === "ingreso" ? "+" : "-"}{formatCurrency(Number(mov.amount))}
                    </Text>
                  </View>
                ))
              )}
              <View style={{ flexDirection: "row", borderTopWidth: recentMovements.length === 0 ? 0 : 1, borderTopColor: "#f1f5f9" }}>
                <TouchableOpacity
                  onPress={() => router.push("/(tabs)/ingresos")}
                  style={{ flex: 1, paddingVertical: 10, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 3, borderRightWidth: 1, borderRightColor: "#f1f5f9" }}
                >
                  <Text style={{ fontSize: 10, fontWeight: "600", color: "#059669" }}>Ver ingresos</Text>
                  <ChevronRight size={10} color="#059669" />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => router.push("/(tabs)/gastos")}
                  style={{ flex: 1, paddingVertical: 10, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 3 }}
                >
                  <Text style={{ fontSize: 10, fontWeight: "600", color: "#e11d48" }}>Ver gastos</Text>
                  <ChevronRight size={10} color="#e11d48" />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
      </View>

      <Modal visible={alertsOpen} animationType="slide" transparent onRequestClose={() => setAlertsOpen(false)}>
        <Pressable
          onPress={() => setAlertsOpen(false)}
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" }}
        >
          <Pressable
            onPress={() => {}}
            style={{
              backgroundColor: "white",
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              padding: 20,
              paddingBottom: insets.bottom + 20,
              maxHeight: "80%",
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
              <Text style={{ fontSize: 15, fontWeight: "700", color: "#1e293b" }}>{d.alertasFinancieras}</Text>
              <TouchableOpacity onPress={() => setAlertsOpen(false)} hitSlop={8}>
                <Text style={{ fontSize: 12, fontWeight: "600", color: "#64748b" }}>{d.antClose}</Text>
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={{ gap: 8 }}>
                {insights.map((insight, i) => renderInsight(insight, i))}
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  )
}
