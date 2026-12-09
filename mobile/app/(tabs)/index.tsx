import { useEffect, useState, useCallback, useMemo, useRef, type ReactNode } from "react"
import { View, Text, ScrollView, RefreshControl, ActivityIndicator, useWindowDimensions, TouchableOpacity } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useRouter } from "expo-router"
import { getDashboardData, getCashflowData, getCategoryCashflowData, getMonthlyBudgets, getFinancialInsights, autoGranularity, granularityLabel } from "@/services/api"
import { formatCurrency } from "@/utils/format"
import { useMonthFilter } from "@/hooks/useMonthFilter"
import { useRealtimeSubscription } from "@/hooks/useRealtimeSubscription"
import { Wallet, TrendingUp, TrendingDown, PiggyBank, ChevronRight, AlertTriangle, ListTodo, CalendarDays, Bell, Activity, LineChart as LineChartIcon, type LucideIcon } from "lucide-react-native"
import type { DashboardData, CashflowPoint, CategoryCashflowItem, FinancialInsight, ChronicOverspendCategory } from "@/types/database"
import LineChart from "@/components/LineChart"
import DateFilter from "@/components/DateFilter"
import CategoryFilter from "@/components/CategoryFilter"
import WorkspaceSelector from "@/components/WorkspaceSelector"
import RecurringCommitmentsCard from "@/components/recurring/RecurringCommitmentsCard"

const PALETTE = ["#6366f1", "#f43f5e", "#10b981", "#f59e0b", "#0ea5e9", "#a855f7", "#84cc16", "#ec4899", "#14b8a6", "#f97316", "#8b5cf6", "#22c55e"]

type QuickActionKey = "gasto" | "ingreso" | "wallet" | "tareas"

const QUICK_ACTIONS: { key: QuickActionKey; label: string; icon: LucideIcon; color: string; bg: string }[] = [
  { key: "gasto", label: "Gasto", icon: TrendingUp, color: "#e11d48", bg: "#fff1f2" },
  { key: "ingreso", label: "Ingreso", icon: TrendingDown, color: "#059669", bg: "#ecfdf5" },
  { key: "wallet", label: "Wallet", icon: Wallet, color: "#2563eb", bg: "#eff6ff" },
  { key: "tareas", label: "Tareas", icon: ListTodo, color: "#4f46e5", bg: "#eef2ff" },
]

function InsightCard({ children }: { children: ReactNode }) {
  return (
    <View style={{ backgroundColor: "white", borderRadius: 12, padding: 10, borderWidth: 1, borderColor: "#f1f5f9", flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
      {children}
    </View>
  )
}

function EmptyChart() {
  return (
    <View style={{ height: 170, justifyContent: "center", alignItems: "center" }}>
      <Text style={{ fontSize: 12, color: "#94a3b8" }}>Sin datos para el período seleccionado</Text>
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

export default function DashboardScreen() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const { width: screenWidth } = useWindowDimensions()
  const { months, setMonths } = useMonthFilter()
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
  const [chartTab, setChartTab] = useState<"categorias" | "flujo">("categorias")
  const [alertIndex, setAlertIndex] = useState(0)
  const [activeTab, setActiveTab] = useState<"calendar" | "alerts" | "analysis" | "activity">("calendar")
  const navNonceRef = useRef(0)

  const contentWidth = screenWidth - 32
  const kpiWidth = (contentWidth - 8) / 2
  const chartWidth = Math.min(contentWidth - 24, 600)
  const safeAlertIndex = Math.min(alertIndex, Math.max(0, insights.length - 1))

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
      const [dashboard, budgets, cashflow, category, insightsData] = await Promise.all([
        getDashboardData(months),
        getMonthlyBudgets(),
        range.startDate ? getCashflowData(range.startDate, range.endDate, granularity) : Promise.resolve([] as CashflowPoint[]),
        range.startDate ? getCategoryCashflowData(range.startDate, range.endDate, granularity) : Promise.resolve({ labels: [], items: [] }),
        getFinancialInsights(),
      ])
      setData(dashboard)
      setCashflowData(cashflow)
      setCategoryItems(category.items)
      setCategoryLabels(category.labels)
      setInsights(insightsData)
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
  }, [months, range, granularity])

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
    if (key === "tareas") {
      router.push("/(tabs)/mis-tareas")
      return
    }
    navNonceRef.current += 1
    const t = String(navNonceRef.current)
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
      label: "Disponible para gastar",
      value: (data?.totalIngresos ?? 0) - (data?.totalBudgeted ?? 0) - (data?.totalGastosSinRubro ?? 0),
      icon: TrendingDown,
      color: "#059669",
      iconBg: "#d1fae5",
      subtitle: `Ingreso inicial: ${formatCurrency(data?.totalIngresos ?? 0)}`,
    },
    {
      label: "Gastos",
      value: data?.totalGastos ?? 0,
      icon: TrendingUp,
      color: "#e11d48",
      iconBg: "#ffe4e6",
    },
    {
      label: "Presupuesto",
      value: (data?.totalBudgeted ?? 0) - (data?.totalGastosConRubro ?? 0),
      icon: Wallet,
      color: "#4f46e5",
      iconBg: "#eef2ff",
      subtitle: `Presupuesto inicial: ${formatCurrency(data?.totalBudgeted ?? 0)}`,
    },
    {
      label: "Saldo real en cuenta a la fecha",
      value: data?.balance ?? 0,
      icon: PiggyBank,
      color: "#475569",
      iconBg: "#f1f5f9",
    },
  ]

  const recentMovements: { id: string; date: string; amount: number; description: string | null; tipo: "ingreso" | "gasto" }[] = [
    ...(data?.recentIncomes?.map((i) => ({ ...i, tipo: "ingreso" as const })) ?? []),
    ...(data?.recentExpenses?.map((e) => ({ ...e, tipo: "gasto" as const })) ?? []),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

  const renderInsight = (insight: FinancialInsight) => {
    if (insight.type === "income_drop") {
      return (
        <InsightCard>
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
        <InsightCard>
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
    return <OverspendCarousel categories={insight.categories} />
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
        <View style={{ marginBottom: 12 }}>
          <WorkspaceSelector />
        </View>

        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <Text style={{ fontSize: 18, fontWeight: "700", color: "#1e293b" }}>Resumen</Text>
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
                key={card.label}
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
                  style={{ marginTop: 4, fontSize: 14, fontWeight: "700", color: "#1e293b" }}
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
                {card.label === "Gastos" && data && data.totalBudgeted > 0 && (
                  <View style={{ marginTop: 6, height: 3, borderRadius: 2, backgroundColor: "#f1f5f9", overflow: "hidden" }}>
                    <View style={{ height: 3, borderRadius: 2, backgroundColor: spentBarColor, width: `${spentPct}%` }} />
                  </View>
                )}
                {card.label === "Presupuesto" && monthlyBudgetId && (
                  <TouchableOpacity
                    hitSlop={8}
                    onPress={() => router.push({ pathname: "/presupuesto-detalle", params: { id: monthlyBudgetId } })}
                    style={{ marginTop: 6, flexDirection: "row", alignItems: "center", gap: 2 }}
                  >
                    <Text style={{ fontSize: 9, fontWeight: "500", color: "#4f46e5" }}>Ver detalle</Text>
                    <ChevronRight size={10} color="#4f46e5" />
                  </TouchableOpacity>
                )}
              </View>
            )
          })}
        </View>

        <View style={{ flexDirection: "row", backgroundColor: "#f1f5f9", borderRadius: 12, padding: 3, marginBottom: 12 }}>
          {([
            ["calendar", "Calendario", CalendarDays],
            ["alerts", "Alertas", Bell],
            ["analysis", "Análisis", LineChartIcon],
            ["activity", "Actividad", Activity],
          ] as const).map(([key, label, Icon]) => (
            <TouchableOpacity
              key={key}
              onPress={() => setActiveTab(key)}
              style={{ flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: "center", justifyContent: "center", gap: 2, backgroundColor: activeTab === key ? "white" : "transparent" }}
            >
              <Icon size={14} color={activeTab === key ? "#4f46e5" : "#94a3b8"} />
              <Text style={{ fontSize: 9, fontWeight: "600", color: activeTab === key ? "#4f46e5" : "#64748b" }}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {activeTab === "calendar" && (
          <View style={{ marginBottom: 12 }}>
            <RecurringCommitmentsCard />
          </View>
        )}

        {activeTab === "alerts" && insights.length > 0 && (
          <View style={{ marginBottom: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <AlertTriangle size={14} color="#d97706" />
                <Text style={{ fontSize: 13, fontWeight: "600", color: "#1e293b" }}>Alertas financieras</Text>
                <View style={{ backgroundColor: "#fef3c7", borderRadius: 999, paddingHorizontal: 6, paddingVertical: 1 }}>
                  <Text style={{ fontSize: 9, fontWeight: "700", color: "#b45309" }}>{insights.length}</Text>
                </View>
              </View>
              {insights.length > 1 && (
                <Text style={{ fontSize: 9, color: "#94a3b8", fontVariant: ["tabular-nums"] }}>{safeAlertIndex + 1}/{insights.length}</Text>
              )}
            </View>

            <ScrollView
              horizontal
              pagingEnabled
              nestedScrollEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(event) => {
                const idx = Math.round(event.nativeEvent.contentOffset.x / Math.max(contentWidth, 1))
                setAlertIndex(Math.max(0, Math.min(insights.length - 1, idx)))
              }}
            >
              {insights.map((insight, i) => (
                <View key={`insight-${i}`} style={{ width: contentWidth }}>
                  {renderInsight(insight)}
                </View>
              ))}
            </ScrollView>

            {insights.length > 1 && (
              <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 5, marginTop: 8 }}>
                {insights.map((_, i) => (
                  <View
                    key={`dot-${i}`}
                    style={{ width: i === safeAlertIndex ? 16 : 6, height: 6, borderRadius: 3, backgroundColor: i === safeAlertIndex ? "#4f46e5" : "#cbd5e1" }}
                  />
                ))}
              </View>
            )}
          </View>
        )}

        {activeTab === "analysis" && (
        <View style={{ backgroundColor: "white", borderRadius: 12, padding: 12, borderWidth: 1, borderColor: "#f1f5f9", marginBottom: 12 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <Text style={{ fontSize: 13, fontWeight: "600", color: "#1e293b" }}>
              {chartTab === "categorias" ? "Gastos por Categoría" : "Flujo de Caja"}
            </Text>
            <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: "#eef2ff" }}>
              <Text style={{ fontSize: 9, fontWeight: "600", color: "#4f46e5", textTransform: "uppercase" }}>Vista: {granularityLabel(granularity)}</Text>
            </View>
          </View>

          <View style={{ flexDirection: "row", backgroundColor: "#f1f5f9", borderRadius: 10, padding: 3, marginBottom: 10 }}>
            {([["categorias", "Categorías"], ["flujo", "Flujo"]] as const).map(([key, label]) => (
              <TouchableOpacity
                key={key}
                onPress={() => setChartTab(key)}
                style={{ flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: "center", backgroundColor: chartTab === key ? "white" : "transparent" }}
              >
                <Text style={{ fontSize: 11, fontWeight: "600", color: chartTab === key ? "#4f46e5" : "#64748b" }}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {chartTab === "categorias" && categoryItems.length > 0 && (
            <View style={{ alignItems: "flex-end", marginBottom: 8 }}>
              <CategoryFilter
                items={categoryItems.map((i) => i.name)}
                value={selectedCategories}
                onChange={setSelectedCategories}
              />
            </View>
          )}

          <View style={{ alignItems: "center" }}>
            {chartTab === "categorias" ? (
              categoryDatasets.length > 0 ? (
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
                <EmptyChart />
              )
            ) : cashflowDatasets.length > 0 ? (
              <LineChart datasets={cashflowDatasets} width={chartWidth} height={170} />
            ) : (
              <EmptyChart />
            )}
          </View>
        </View>
        )}

        {activeTab === "activity" && (
        <>
        <Text style={{ fontSize: 13, fontWeight: "600", color: "#334155", marginBottom: 8 }}>Últimos movimientos</Text>
        <View style={{ backgroundColor: "white", borderRadius: 12, borderWidth: 1, borderColor: "#f1f5f9", overflow: "hidden" }}>
          {recentMovements.length === 0 ? (
            <View style={{ padding: 16, alignItems: "center" }}>
              <Text style={{ fontSize: 11, color: "#94a3b8" }}>Sin movimientos en este período</Text>
            </View>
          ) : (
            recentMovements.slice(0, 5).map((mov) => (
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
                  <Text style={{ fontSize: 9, color: "#94a3b8" }}>
                    {new Date(mov.date).toLocaleDateString("es-CO", { day: "numeric", month: "short" })}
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
        </>
        )}
      </View>
    </ScrollView>
  )
}
