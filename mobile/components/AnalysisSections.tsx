import { View, Text, useWindowDimensions } from "react-native"
import { ArrowDownRight, ArrowUpRight, CalendarRange, Minus, Target, TrendingUp, Wallet } from "lucide-react-native"
import { formatCurrency } from "@/utils/format"
import { useLanguage } from "@/i18n"
import type { AnalysisDashboard, BudgetRealItem, KpiDelta } from "@/lib/analysis"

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
      <View style={{ backgroundColor: "#f8fafc", borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2, alignSelf: "flex-start" }}>
        <Text style={{ fontSize: 8, fontWeight: "600", color: "#64748b" }}>{noPreviousLabel}</Text>
      </View>
    )
  }
  if (delta.changePercent === null) {
    return (
      <View style={{ backgroundColor: "#f8fafc", borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2, alignSelf: "flex-start" }}>
        <Text style={{ fontSize: 8, fontWeight: "600", color: "#64748b" }}>
          {previousLabel}: {formatCurrency(delta.previous)}
        </Text>
      </View>
    )
  }
  if (delta.changePercent === 0) {
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: "#f8fafc", borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2, alignSelf: "flex-start" }}>
        <Minus size={9} color="#64748b" />
        <Text style={{ fontSize: 8, fontWeight: "600", color: "#64748b" }}>0% {previousLabel}</Text>
      </View>
    )
  }
  const up = delta.changePercent > 0
  const good = up === goodWhenUp
  const Icon = up ? ArrowUpRight : ArrowDownRight
  const color = good ? "#059669" : "#e11d48"
  const bg = good ? "#ecfdf5" : "#fff1f2"
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: bg, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2, alignSelf: "flex-start" }}>
      <Icon size={9} color={color} />
      <Text style={{ fontSize: 8, fontWeight: "600", color }} numberOfLines={1}>
        {up ? "+" : "-"}
        {Math.abs(delta.changePercent)}% {previousLabel}
      </Text>
    </View>
  )
}

function statusColor(status: BudgetRealItem["status"]): string {
  if (status === "over") return "#f43f5e"
  if (status === "warning") return "#f59e0b"
  return "#10b981"
}

export default function AnalysisSections({ analysis }: { analysis: AnalysisDashboard | null }) {
  const { dictionary } = useLanguage()
  const d = dictionary.dashboard
  const { width: screenWidth } = useWindowDimensions()
  const contentWidth = screenWidth - 32
  const kpiWidth = (contentWidth - 8) / 2

  if (!analysis) return null

  const { kpis, budgetVsReal, budgetMonth, dailySpend, dailyAverage, maxDay, weekendAverage, weekdayAverage, projection } = analysis
  const maxTotal = dailySpend.reduce((max, point) => Math.max(max, point.total), 0)
  const prevLabel = d.analysisVsPrevious
  const noPrevLabel = d.analysisNoPrevious

  const kpiCards = [
    {
      label: d.ingresos,
      value: formatCurrency(kpis.ingresos.value),
      color: "#059669",
      icon: Wallet,
      iconBg: "#d1fae5",
      iconColor: "#059669",
      delta: kpis.ingresos,
      goodWhenUp: true,
    },
    {
      label: d.gastos,
      value: formatCurrency(kpis.gastos.value),
      color: "#e11d48",
      icon: TrendingUp,
      iconBg: "#ffe4e6",
      iconColor: "#e11d48",
      delta: kpis.gastos,
      goodWhenUp: false,
    },
    {
      label: d.analysisSavings,
      value: formatCurrency(kpis.ahorro.value),
      color: kpis.ahorro.value >= 0 ? "#4f46e5" : "#e11d48",
      icon: Target,
      iconBg: "#eef2ff",
      iconColor: "#4f46e5",
      delta: kpis.ahorro,
      goodWhenUp: true,
    },
    {
      label: d.analysisSavingsRate,
      value: `${kpis.tasaAhorro.value}%`,
      color: "#1e293b",
      icon: ArrowUpRight,
      iconBg: "#f1f5f9",
      iconColor: "#64748b",
      delta: kpis.tasaAhorro,
      goodWhenUp: true,
    },
  ]

  const cardStyle = {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#f1f5f9",
  }

  return (
    <View style={{ gap: 12 }}>
      <View>
        <Text style={{ fontSize: 13, fontWeight: "600", color: "#1e293b", marginBottom: 8 }}>{d.analysisKpisTitle}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {kpiCards.map((card) => {
            const Icon = card.icon
            return (
              <View key={card.label} style={{ width: kpiWidth, backgroundColor: "white", borderRadius: 12, padding: 10, borderWidth: 1, borderColor: "#f1f5f9" }}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                  <Text style={{ flex: 1, fontSize: 9, fontWeight: "500", color: "#64748b" }} numberOfLines={1}>{card.label}</Text>
                  <View style={{ padding: 4, borderRadius: 7, backgroundColor: card.iconBg }}>
                    <Icon size={12} color={card.iconColor} />
                  </View>
                </View>
                <Text style={{ fontSize: 13, fontWeight: "700", color: card.color, marginTop: 4 }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                  {card.value}
                </Text>
                <View style={{ marginTop: 4 }}>
                  <DeltaBadge delta={card.delta} goodWhenUp={card.goodWhenUp} previousLabel={prevLabel} noPreviousLabel={noPrevLabel} />
                </View>
              </View>
            )
          })}
        </View>
      </View>

      <View style={cardStyle}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <Text style={{ fontSize: 13, fontWeight: "600", color: "#1e293b" }}>{d.budgetVsRealTitle}</Text>
          <View style={{ backgroundColor: "#eef2ff", borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}>
            <Text style={{ fontSize: 9, fontWeight: "600", color: "#4f46e5" }}>{budgetMonth}</Text>
          </View>
        </View>
        {budgetVsReal.length === 0 ? (
          <Text style={{ fontSize: 11, color: "#94a3b8", textAlign: "center", paddingVertical: 12 }}>{d.budgetNoCategories}</Text>
        ) : (
          <View style={{ gap: 9 }}>
            {budgetVsReal.map((item) => (
              <View key={item.id}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 6, marginBottom: 3 }}>
                  <Text style={{ flex: 1, fontSize: 11, fontWeight: "500", color: "#334155" }} numberOfLines={1}>{item.name}</Text>
                  <Text style={{ fontSize: 9, color: "#64748b" }} numberOfLines={1}>
                    {formatCurrency(item.spent)} / {formatCurrency(item.budgeted)}
                  </Text>
                  <Text style={{ fontSize: 9, fontWeight: "700", color: statusColor(item.status) }}>{item.percent}%</Text>
                </View>
                <View style={{ height: 5, borderRadius: 3, backgroundColor: "#f1f5f9", overflow: "hidden" }}>
                  <View style={{ height: 5, borderRadius: 3, backgroundColor: statusColor(item.status), width: `${Math.min(100, item.percent)}%` }} />
                </View>
                <Text style={{ fontSize: 8, color: "#94a3b8", marginTop: 2 }}>
                  {item.status === "over"
                    ? `${d.budgetOver}: ${formatCurrency(Math.abs(item.remaining))}`
                    : `${d.budgetRemaining}: ${formatCurrency(item.remaining)}`}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>

      <View style={cardStyle}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13, fontWeight: "600", color: "#1e293b" }}>{d.projectionTitle}</Text>
            <Text style={{ fontSize: 10, color: "#64748b", marginTop: 2 }}>{d.projectionSubtitle}</Text>
          </View>
          <View style={{ padding: 5, borderRadius: 8, backgroundColor: "#eef2ff" }}>
            <CalendarRange size={14} color="#4f46e5" />
          </View>
        </View>
        {projection ? (
          <View style={{ gap: 8 }}>
            <View>
              <Text style={{ fontSize: 10, color: "#64748b" }}>{d.projectionProjected}</Text>
              <Text style={{ fontSize: 20, fontWeight: "700", color: projection.difference !== null && projection.difference > 0 ? "#e11d48" : "#4f46e5" }}>
                {formatCurrency(projection.projected)}
              </Text>
            </View>
            {projection.difference === null ? (
              <View style={{ backgroundColor: "#f8fafc", borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, alignSelf: "flex-start" }}>
                <Text style={{ fontSize: 9, fontWeight: "600", color: "#64748b" }}>{d.projectionNoBudget}</Text>
              </View>
            ) : projection.difference > 0 ? (
              <View style={{ backgroundColor: "#fff1f2", borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, alignSelf: "flex-start" }}>
                <Text style={{ fontSize: 9, fontWeight: "600", color: "#e11d48" }}>
                  {d.projectionOver}: +{formatCurrency(projection.difference)} ({projection.differencePercent}%)
                </Text>
              </View>
            ) : (
              <View style={{ backgroundColor: "#ecfdf5", borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, alignSelf: "flex-start" }}>
                <Text style={{ fontSize: 9, fontWeight: "600", color: "#059669" }}>
                  {d.projectionUnder}: -{formatCurrency(Math.abs(projection.difference))}
                </Text>
              </View>
            )}
            <View style={{ gap: 4 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ fontSize: 10, color: "#64748b" }}>{d.projectionSpent}</Text>
                <Text style={{ fontSize: 10, fontWeight: "600", color: "#334155" }}>{formatCurrency(projection.spent)}</Text>
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ fontSize: 10, color: "#64748b" }}>{d.projectionBudgeted}</Text>
                <Text style={{ fontSize: 10, fontWeight: "600", color: "#334155" }}>
                  {projection.budgeted > 0 ? formatCurrency(projection.budgeted) : "—"}
                </Text>
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ fontSize: 10, color: "#64748b" }}>{d.projectionDailyAvg}</Text>
                <Text style={{ fontSize: 10, fontWeight: "600", color: "#334155" }}>{formatCurrency(projection.dailyAverage)}</Text>
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ fontSize: 10, color: "#64748b" }}>
                  {projection.daysElapsed} / {projection.daysInMonth} {d.projectionDays}
                </Text>
              </View>
            </View>
          </View>
        ) : (
          <Text style={{ fontSize: 11, color: "#94a3b8" }}>{d.projectionNoBudget}</Text>
        )}
      </View>

      <View style={cardStyle}>
        <Text style={{ fontSize: 13, fontWeight: "600", color: "#1e293b", marginBottom: 8 }}>{d.dailySpendTitle}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5, marginBottom: 10 }}>
          <View style={{ backgroundColor: "#eef2ff", borderRadius: 999, paddingHorizontal: 7, paddingVertical: 3 }}>
            <Text style={{ fontSize: 8, fontWeight: "600", color: "#4f46e5" }}>{d.dailySpendAvg}: {formatCurrency(dailyAverage)}</Text>
          </View>
          {maxDay ? (
            <View style={{ backgroundColor: "#fff1f2", borderRadius: 999, paddingHorizontal: 7, paddingVertical: 3 }}>
              <Text style={{ fontSize: 8, fontWeight: "600", color: "#e11d48" }}>{d.dailySpendMax}: {maxDay.label} · {formatCurrency(maxDay.total)}</Text>
            </View>
          ) : null}
          <View style={{ backgroundColor: "#fffbeb", borderRadius: 999, paddingHorizontal: 7, paddingVertical: 3 }}>
            <Text style={{ fontSize: 8, fontWeight: "600", color: "#d97706" }}>{d.dailySpendWeekend}: {formatCurrency(weekendAverage)}</Text>
          </View>
          <View style={{ backgroundColor: "#ecfdf5", borderRadius: 999, paddingHorizontal: 7, paddingVertical: 3 }}>
            <Text style={{ fontSize: 8, fontWeight: "600", color: "#059669" }}>{d.dailySpendWeekday}: {formatCurrency(weekdayAverage)}</Text>
          </View>
        </View>
        {maxTotal <= 0 ? (
          <Text style={{ fontSize: 11, color: "#94a3b8", textAlign: "center", paddingVertical: 12 }}>{d.dailyNoData}</Text>
        ) : (
          <>
            <View style={{ height: 80, flexDirection: "row", alignItems: "flex-end" }}>
              {dailySpend.map((point) => {
                const dow = new Date(point.date + "T00:00:00").getDay()
                const isWeekend = dow === 0 || dow === 6
                const height = point.total > 0 ? Math.max(2, (point.total / maxTotal) * 76) : 1
                return (
                  <View key={point.date} style={{ flex: 1, paddingHorizontal: 0.5, justifyContent: "flex-end", height: "100%" }}>
                    <View
                      style={{
                        height,
                        borderRadius: 2,
                        backgroundColor: point.total > 0 ? (isWeekend ? "#fbbf24" : "#6366f1") : "#f1f5f9",
                      }}
                    />
                  </View>
                )
              })}
            </View>
            <View style={{ flexDirection: "row", marginTop: 4 }}>
              {dailySpend.map((point) => (
                <Text key={point.date} style={{ flex: 1, textAlign: "center", fontSize: 7, color: "#94a3b8" }} numberOfLines={1}>
                  {point.day === 1 || point.day % 5 === 0 || point.date === dailySpend[dailySpend.length - 1]?.date ? point.day : ""}
                </Text>
              ))}
            </View>
          </>
        )}
      </View>
    </View>
  )
}
