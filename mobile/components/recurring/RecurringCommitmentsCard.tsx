import { useCallback, useState } from "react"
import { View, Text, TouchableOpacity } from "react-native"
import { useFocusEffect, useRouter } from "expo-router"
import { CalendarClock, Plus, ChevronRight } from "lucide-react-native"
import { getRecurringCommitments } from "@/services/recurring"
import { formatCurrency } from "@/utils/format"
import {
  formatRecurringDate,
  getRecurringSemaforoColor,
  monthlyProvision,
  semaforoColors,
} from "@/lib/recurring"
import type { RecurringCommitment } from "@/types/database"

export default function RecurringCommitmentsCard() {
  const router = useRouter()
  const [items, setItems] = useState<RecurringCommitment[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      const rows = await getRecurringCommitments()
      setItems(rows.filter((r) => r.status !== "paid"))
    } catch (err) {
      console.error("[KellyCash][Mobile][RecurringCard] load failed", err)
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
  const monthly = active.reduce((sum, r) => sum + monthlyProvision(r), 0)
  const upcoming = [...active].sort((a, b) => a.next_due_date.localeCompare(b.next_due_date)).slice(0, 4)

  return (
    <View className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
      <View className="flex-row items-center justify-between px-4 py-3 border-b border-slate-100">
        <View className="flex-row items-center gap-2">
          <CalendarClock size={15} color="#4f46e5" />
          <Text className="text-sm font-semibold text-slate-800">Compromisos recurrentes</Text>
        </View>
        <TouchableOpacity
          onPress={() => router.push("/(tabs)/compromisos-recurrentes" as any)}
          className="flex-row items-center gap-0.5"
        >
          <Text className="text-[11px] font-medium text-indigo-600">Ver todos</Text>
          <ChevronRight size={12} color="#4f46e5" />
        </TouchableOpacity>
      </View>

      {active.length > 0 && (
        <View className="flex-row gap-2 px-4 py-3 border-b border-slate-100">
          <View className="flex-1 rounded-lg bg-indigo-50 px-3 py-2">
            <Text className="text-[9px] font-medium text-indigo-500">Provisión mensual</Text>
            <Text className="text-xs font-bold text-indigo-700">{formatCurrency(monthly)}</Text>
          </View>
          <View className="flex-1 rounded-lg bg-slate-50 px-3 py-2">
            <Text className="text-[9px] font-medium text-slate-500">Activos</Text>
            <Text className="text-xs font-bold text-slate-700">{active.length}</Text>
          </View>
        </View>
      )}

      {loading ? (
        <View className="px-4 py-5 items-center">
          <Text className="text-[11px] text-slate-400">Cargando...</Text>
        </View>
      ) : upcoming.length === 0 ? (
        <View className="px-4 py-5 items-center">
          <Text className="text-[11px] text-slate-400 text-center mb-2">
            Aún no tienes compromisos recurrentes
          </Text>
          <TouchableOpacity
            onPress={() => router.push("/(tabs)/compromisos-recurrentes" as any)}
            className="flex-row items-center gap-1 bg-indigo-600 rounded-lg px-3 py-1.5"
          >
            <Plus size={12} color="white" />
            <Text className="text-[11px] font-semibold text-white">Crear compromiso</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View>
          {upcoming.map((c) => {
            const color = semaforoColors(getRecurringSemaforoColor(c))
            const target = Number(c.target_amount) || 0
            const saved = Number(c.saved_amount) || 0
            const progress = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0
            return (
              <View key={c.id} className="px-4 py-2.5 border-b border-slate-50">
                <View className="flex-row items-center gap-2">
                  <View className="w-2 h-2 rounded-full" style={{ backgroundColor: color.dot }} />
                  <Text className="flex-1 text-xs font-semibold text-slate-700" numberOfLines={1}>
                    {c.name}
                  </Text>
                  <Text className="text-[10px] text-slate-400">{formatRecurringDate(c.next_due_date)}</Text>
                </View>
                <View className="flex-row items-center gap-2 mt-1.5">
                  <View className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <View className="h-full rounded-full" style={{ width: `${progress}%`, backgroundColor: color.dot }} />
                  </View>
                  <Text className="text-[9px] text-slate-400 tabular-nums">
                    {formatCurrency(saved)}/{formatCurrency(target)}
                  </Text>
                </View>
              </View>
            )
          })}
        </View>
      )}
    </View>
  )
}
