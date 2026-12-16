import { useCallback, useRef, useState } from "react"
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
  Pressable,
  useWindowDimensions,
} from "react-native"
import { useFocusEffect, useRouter } from "expo-router"
import {
  CalendarClock,
  Plus,
  ChevronRight,
  ChevronDown,
  ChevronLeft,
  ArrowRight,
  Info,
  X,
} from "lucide-react-native"
import { getRecurringCommitments } from "@/services/recurring"
import { formatCurrency, todayString } from "@/utils/format"
import {
  contributionPerPeriod,
  daysUntil,
  formatRecurringDate,
  getRecurringSemaforoColor,
  monthlyProvision,
  semaforoColors,
} from "@/lib/recurring"
import type { RecurringCommitment } from "@/types/database"

const HORIZON_DAYS = 90

export default function RecurringCommitmentsCard() {
  const router = useRouter()
  const { width } = useWindowDimensions()
  const scrollRef = useRef<ScrollView>(null)
  const [items, setItems] = useState<RecurringCommitment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [othersOpen, setOthersOpen] = useState(false)

  const today = todayString()
  const cardWidth = Math.min(width - 64, 280)

  const load = useCallback(async () => {
    try {
      setError("")
      const rows = await getRecurringCommitments()
      setItems(rows)
    } catch (err) {
      console.error("[KellyCash][Mobile][RecurringCard] load failed", err)
      setError("No se pudieron cargar los compromisos recurrentes.")
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [])

  useFocusEffect(
    useCallback(() => {
      load()
    }, [load])
  )

  const active = items.filter((r) => r.status === "active")
  const monthlyTotal = active.reduce((sum, r) => sum + monthlyProvision(r, today), 0)
  const dueSoon = [...active]
    .filter((r) => daysUntil(r.next_due_date, today) <= HORIZON_DAYS)
    .sort((a, b) => a.next_due_date.localeCompare(b.next_due_date))
  const dueSoonIds = new Set(dueSoon.map((r) => r.id))
  const othersActive = active.filter((r) => !dueSoonIds.has(r.id))
  const othersTotal = othersActive.reduce((sum, r) => sum + monthlyProvision(r, today), 0)

  const legend = [
    { color: "#ef4444", label: "Urgente" },
    { color: "#eab308", label: "Próximo" },
    { color: "#22c55e", label: "Al día" },
  ]

  const scroll = (direction: number) => {
    scrollRef.current?.scrollTo({ x: direction * cardWidth, animated: true })
  }

  const periodLabel = (commitment: RecurringCommitment) => {
    const freq = commitment.contribution_frequency ?? "monthly"
    if (freq === "weekly") return "Aporte semanal"
    if (freq === "biweekly") return "Aporte quincenal"
    return "Ahorro mensual"
  }

  const daysLabel = (days: number) => {
    if (days === 0) return "Vence hoy"
    if (days > 0) return `En ${days} días`
    return `Vencido hace ${Math.abs(days)} días`
  }

  return (
    <View style={{ backgroundColor: "white", borderRadius: 12, borderWidth: 1, borderColor: "#f1f5f9", overflow: "hidden" }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#f1f5f9" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1, minWidth: 0 }}>
          <View style={{ padding: 6, borderRadius: 8, backgroundColor: "#eef2ff" }}>
            <CalendarClock size={15} color="#4f46e5" />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: 13, fontWeight: "600", color: "#1e293b" }} numberOfLines={1}>
              Compromisos recurrentes
            </Text>
            <Text style={{ fontSize: 10, color: "#64748b" }} numberOfLines={1}>
              Próximos 90 días
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <TouchableOpacity hitSlop={8} onPress={() => scroll(-1)} style={{ padding: 4, borderRadius: 6 }}>
            <ChevronLeft size={14} color="#94a3b8" />
          </TouchableOpacity>
          <TouchableOpacity hitSlop={8} onPress={() => scroll(1)} style={{ padding: 4, borderRadius: 6 }}>
            <ChevronRight size={14} color="#94a3b8" />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push("/(tabs)/compromisos-recurrentes" as any)}
            style={{ flexDirection: "row", alignItems: "center", gap: 2, marginLeft: 4 }}
          >
            <Text style={{ fontSize: 10, fontWeight: "500", color: "#4f46e5" }}>Ver todos</Text>
            <ArrowRight size={10} color="#4f46e5" />
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <Text style={{ padding: 14, fontSize: 11, color: "#64748b" }}>Cargando...</Text>
      ) : error ? (
        <Text style={{ padding: 14, fontSize: 11, color: "#e11d48" }}>{error}</Text>
      ) : active.length === 0 ? (
        <View style={{ paddingHorizontal: 14, paddingVertical: 18, alignItems: "center" }}>
          <Text style={{ fontSize: 11, color: "#64748b", textAlign: "center", marginBottom: 8 }}>
            Aún no tienes compromisos recurrentes
          </Text>
          <TouchableOpacity
            onPress={() => router.push("/(tabs)/compromisos-recurrentes" as any)}
            style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#4f46e5", borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 }}
          >
            <Plus size={12} color="white" />
            <Text style={{ fontSize: 11, fontWeight: "600", color: "white" }}>Crear compromiso</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={{ padding: 14 }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: 8, marginBottom: 10 }}>
            <View>
              <Text style={{ fontSize: 10, fontWeight: "500", color: "#64748b" }}>
                Provisión mensual <Text style={{ color: "#94a3b8" }}>({active.length} activos)</Text>
              </Text>
              <Text style={{ fontSize: 16, fontWeight: "700", color: "#4f46e5" }}>
                {formatCurrency(monthlyTotal)}
              </Text>
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
              {legend.map((item) => (
                <View key={item.label} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                  <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: item.color }} />
                  <Text style={{ fontSize: 9, fontWeight: "500", color: "#64748b" }}>{item.label}</Text>
                </View>
              ))}
            </View>
          </View>

          {dueSoon.length > 0 && (
            <ScrollView
              ref={scrollRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              snapToInterval={cardWidth + 8}
              decelerationRate="fast"
              contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
            >
              {dueSoon.map((commitment) => {
                const colors = semaforoColors(getRecurringSemaforoColor(commitment, today))
                const days = daysUntil(commitment.next_due_date, today)
                const provision = monthlyProvision(commitment, today)
                const perPeriod = contributionPerPeriod(commitment, today)
                const target = Number(commitment.target_amount)
                const saved = Number(commitment.saved_amount)
                const missing = Math.max(0, target - saved)
                const expanded = expandedId === commitment.id

                return (
                  <TouchableOpacity
                    key={commitment.id}
                    activeOpacity={0.8}
                    onPress={() => setExpandedId(expanded ? null : commitment.id)}
                    style={{
                      width: cardWidth,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: "#f1f5f9",
                      borderLeftWidth: 4,
                      borderLeftColor: colors.border,
                      backgroundColor: "white",
                      padding: 10,
                    }}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
                      <Text style={{ flex: 1, fontSize: 11, fontWeight: "600", color: "#0f172a" }} numberOfLines={1}>
                        {commitment.name}
                      </Text>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.dot }} />
                        <ChevronDown
                          size={12}
                          color="#94a3b8"
                          style={{ transform: [{ rotate: expanded ? "180deg" : "0deg" }] }}
                        />
                      </View>
                    </View>

                    <Text style={{ marginTop: 4, fontSize: 9, color: "#64748b" }} numberOfLines={1}>
                      {formatRecurringDate(commitment.next_due_date)}
                    </Text>
                    <Text style={{ fontSize: 9, fontWeight: "500", color: colors.text }}>
                      {daysLabel(days)}
                    </Text>

                    <View style={{ marginTop: 6, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
                      <Text style={{ flex: 1, fontSize: 8, color: "#94a3b8" }} numberOfLines={1}>Provisión mensual</Text>
                      <Text style={{ fontSize: 10, fontWeight: "600", color: "#4f46e5" }}>{formatCurrency(provision)}</Text>
                    </View>
                    <View style={{ marginTop: 2, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
                      <Text style={{ flex: 1, fontSize: 8, color: "#94a3b8" }} numberOfLines={1}>Falta por ahorrar</Text>
                      <Text style={{ fontSize: 10, fontWeight: "600", color: "#334155" }}>{formatCurrency(missing)}</Text>
                    </View>

                    {expanded && (
                      <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: "#f1f5f9", gap: 4 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
                          <Text style={{ fontSize: 9, color: "#94a3b8" }}>Ahorrado</Text>
                          <Text style={{ fontSize: 9, color: "#334155" }}>{formatCurrency(saved)} / {formatCurrency(target)}</Text>
                        </View>
                        <View style={{ height: 4, borderRadius: 2, backgroundColor: "#f1f5f9", overflow: "hidden" }}>
                          <View
                            style={{
                              height: 4,
                              borderRadius: 2,
                              backgroundColor: saved >= target ? "#10b981" : "#6366f1",
                              width: `${target > 0 ? Math.min(100, (saved / target) * 100) : 0}%`,
                            }}
                          />
                        </View>
                        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
                          <Text style={{ fontSize: 9, color: "#94a3b8" }}>{periodLabel(commitment)}</Text>
                          <Text style={{ fontSize: 9, color: "#475569" }}>{formatCurrency(perPeriod)}</Text>
                        </View>
                      </View>
                    )}
                  </TouchableOpacity>
                )
              })}
            </ScrollView>
          )}

          {othersActive.length > 0 && (
            <View style={{ marginTop: 8, flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              <Text style={{ fontSize: 10, color: "#64748b" }}>
                +{othersActive.length} más activos · Aportan este mes{" "}
                <Text style={{ fontWeight: "600", color: "#4f46e5" }}>{formatCurrency(othersTotal)}</Text>
              </Text>
              <TouchableOpacity
                onPress={() => setOthersOpen(true)}
                hitSlop={8}
                style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: "#eef2ff", alignItems: "center", justifyContent: "center" }}
              >
                <Info size={12} color="#4f46e5" />
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      <Modal visible={othersOpen} transparent animationType="fade" onRequestClose={() => setOthersOpen(false)}>
        <Pressable onPress={() => setOthersOpen(false)} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "center", paddingHorizontal: 20 }}>
          <Pressable onPress={() => {}} style={{ backgroundColor: "white", borderRadius: 16, padding: 16, maxHeight: "75%" }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
              <Text style={{ fontSize: 14, fontWeight: "700", color: "#1e293b" }}>Otros compromisos activos</Text>
              <TouchableOpacity onPress={() => setOthersOpen(false)} hitSlop={8}>
                <X size={16} color="#94a3b8" />
              </TouchableOpacity>
            </View>
            <Text style={{ fontSize: 11, color: "#64748b", marginBottom: 10 }}>
              Estos compromisos vencen después de 90 días y también suman a tu provisión mensual.
            </Text>
            <ScrollView contentContainerStyle={{ gap: 8 }}>
              {[...othersActive]
                .sort((a, b) => a.next_due_date.localeCompare(b.next_due_date))
                .map((commitment) => {
                  const colors = semaforoColors(getRecurringSemaforoColor(commitment, today))
                  const target = Number(commitment.target_amount)
                  const saved = Number(commitment.saved_amount)
                  const missing = Math.max(0, target - saved)
                  const provision = monthlyProvision(commitment, today)
                  return (
                    <View
                      key={commitment.id}
                      style={{
                        borderRadius: 10,
                        borderWidth: 1,
                        borderColor: "#f1f5f9",
                        borderLeftWidth: 4,
                        borderLeftColor: colors.border,
                        padding: 10,
                        backgroundColor: "white",
                      }}
                    >
                      <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={{ fontSize: 12, fontWeight: "600", color: "#0f172a" }} numberOfLines={1}>{commitment.name}</Text>
                          <Text style={{ fontSize: 10, color: "#64748b" }}>{formatRecurringDate(commitment.next_due_date)}</Text>
                        </View>
                        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.dot, marginTop: 4 }} />
                      </View>
                      <View style={{ marginTop: 6, flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                        <View>
                          <Text style={{ fontSize: 9, color: "#94a3b8" }}>Provisión mensual</Text>
                          <Text style={{ fontSize: 11, fontWeight: "600", color: "#4f46e5" }}>{formatCurrency(provision)}</Text>
                        </View>
                        <View style={{ alignItems: "flex-end" }}>
                          <Text style={{ fontSize: 9, color: "#94a3b8" }}>Falta por ahorrar</Text>
                          <Text style={{ fontSize: 11, fontWeight: "600", color: "#334155" }}>{formatCurrency(missing)}</Text>
                        </View>
                      </View>
                    </View>
                  )
                })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  )
}
