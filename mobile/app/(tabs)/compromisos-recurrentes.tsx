import { useCallback, useState } from "react"
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Switch,
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useFocusEffect, useRouter } from "expo-router"
import { Plus, X, Pencil, Trash2, CalendarClock, CheckCircle2, RefreshCw, Pause, Play } from "lucide-react-native"
import {
  createRecurringCommitment,
  updateRecurringCommitment,
  deleteRecurringCommitment,
  markRecurringCommitmentPaid,
  setRecurringCommitmentStatus,
} from "@/services/recurring"
import { loadRecurringCommitmentsData } from "@/services/screenData"
import { useCachedQuery } from "@/hooks/useCachedQuery"
import { ListSkeleton } from "@/components/ui/Skeleton"
import { formatCurrency, todayString } from "@/utils/format"
import {
  RECURRING_FREQUENCIES,
  CONTRIBUTION_FREQUENCIES,
  formatRecurringDate,
  getRecurringSemaforoColor,
  monthlyProvision,
  contributionPerPeriod,
  semaforoColors,
} from "@/lib/recurring"
import type {
  RecurringCommitment,
  RecurringCommitmentFrequency,
  RecurringContributionFrequency,
  RecurringCommitmentStatus,
  RecurringCommitmentInput,
} from "@/types/database"

const STATUS_LABEL: Record<RecurringCommitmentStatus, string> = {
  active: "Activo",
  paid: "Pagado",
  paused: "Pausado",
}

const SEMAFORO_LABEL = { red: "Urgente", yellow: "Atención", green: "Al día", gray: "Inactivo" } as const

type Draft = {
  name: string
  description: string
  category: string
  target_amount: string
  saved_amount: string
  next_due_date: string
  frequency: RecurringCommitmentFrequency
  custom_months: string
  contribution_frequency: RecurringContributionFrequency
}

const emptyDraft = (): Draft => ({
  name: "",
  description: "",
  category: "General",
  target_amount: "",
  saved_amount: "0",
  next_due_date: todayString(),
  frequency: "monthly",
  custom_months: "",
  contribution_frequency: "monthly",
})

const EMPTY_RECURRING: RecurringCommitment[] = []

export default function CompromisosRecurrentesScreen() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const [submitting, setSubmitting] = useState(false)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<RecurringCommitment | null>(null)
  const [draft, setDraft] = useState<Draft>(emptyDraft())

  const [payTarget, setPayTarget] = useState<RecurringCommitment | null>(null)
  const [payDate, setPayDate] = useState(todayString())
  const [renew, setRenew] = useState(true)

  const {
    data: snapshot,
    isInitialLoading,
    isRefreshing,
    error: loadError,
    refresh,
  } = useCachedQuery({
    screen: "compromisos-recurrentes",
    tags: ["recurring"],
    loader: loadRecurringCommitmentsData,
    errorMessage: "No se pudieron cargar los compromisos recurrentes.",
  })

  const items = snapshot?.items ?? EMPTY_RECURRING

  const load = useCallback(async () => {
    await refresh(false)
  }, [refresh])

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load])
  )

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((prev) => ({ ...prev, [key]: value }))

  const openNew = () => {
    setEditing(null)
    setDraft(emptyDraft())
    setModalOpen(true)
  }

  const openEdit = (c: RecurringCommitment) => {
    setEditing(c)
    setDraft({
      name: c.name,
      description: c.description ?? "",
      category: c.category || "General",
      target_amount: String(c.target_amount),
      saved_amount: String(c.saved_amount),
      next_due_date: c.next_due_date,
      frequency: c.frequency,
      custom_months: c.custom_months != null ? String(c.custom_months) : "",
      contribution_frequency: c.contribution_frequency ?? "monthly",
    })
    setModalOpen(true)
  }

  const handleSubmit = async () => {
    const target = parseFloat(draft.target_amount)
    const saved = parseFloat(draft.saved_amount || "0")
    if (!draft.name.trim()) {
      Alert.alert("Error", "Escribe un nombre.")
      return
    }
    if (!Number.isFinite(target) || target <= 0) {
      Alert.alert("Error", "El monto objetivo debe ser mayor a 0.")
      return
    }
    if (!Number.isFinite(saved) || saved < 0) {
      Alert.alert("Error", "El monto ahorrado no es válido.")
      return
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.next_due_date)) {
      Alert.alert("Error", "La fecha debe tener formato YYYY-MM-DD.")
      return
    }
    if (draft.frequency === "custom" && !(parseInt(draft.custom_months, 10) >= 1)) {
      Alert.alert("Error", "Indica cada cuántos meses se repite.")
      return
    }

    const input: RecurringCommitmentInput = {
      name: draft.name.trim(),
      description: draft.description.trim(),
      category: draft.category.trim() || "General",
      target_amount: target,
      saved_amount: saved,
      next_due_date: draft.next_due_date,
      frequency: draft.frequency,
      custom_months: draft.frequency === "custom" ? parseInt(draft.custom_months, 10) : null,
      contribution_frequency: draft.contribution_frequency,
    }

    setSubmitting(true)
    try {
      if (editing) await updateRecurringCommitment(editing.id, input)
      else await createRecurringCommitment(input)
      setModalOpen(false)
      await load()
    } catch (err) {
      console.error("[KellyCash][Mobile][Recurring] save failed", err)
      Alert.alert("Error", "No se pudo guardar el compromiso.")
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = (c: RecurringCommitment) => {
    Alert.alert("Eliminar compromiso", `¿Eliminar "${c.name}"?`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteRecurringCommitment(c.id)
            await load()
          } catch {
            Alert.alert("Error", "No se pudo eliminar.")
          }
        },
      },
    ])
  }

  const toggleStatus = async (c: RecurringCommitment) => {
    try {
      await setRecurringCommitmentStatus(c.id, c.status === "paused" ? "active" : "paused")
      await load()
    } catch {
      Alert.alert("Error", "No se pudo cambiar el estado.")
    }
  }

  const openPay = (c: RecurringCommitment) => {
    setPayTarget(c)
    setPayDate(todayString())
    setRenew(true)
  }

  const confirmPay = async () => {
    if (!payTarget) return
    if (!/^\d{4}-\d{2}-\d{2}$/.test(payDate)) {
      Alert.alert("Error", "La fecha debe tener formato YYYY-MM-DD.")
      return
    }
    setSubmitting(true)
    try {
      await markRecurringCommitmentPaid(payTarget.id, { paidDate: payDate, renew })
      setPayTarget(null)
      await load()
    } catch (err) {
      console.error("[KellyCash][Mobile][Recurring] pay failed", err)
      Alert.alert("Error", "No se pudo registrar el pago.")
    } finally {
      setSubmitting(false)
    }
  }

  if (isInitialLoading) {
    return <ListSkeleton topInset={insets.top} />
  }

  const active = items.filter((c) => c.status === "active")
  const monthly = active.reduce((sum, c) => sum + monthlyProvision(c), 0)
  const totalTarget = active.reduce((sum, c) => sum + Number(c.target_amount), 0)
  const totalSaved = active.reduce((sum, c) => sum + Number(c.saved_amount), 0)

  return (
    <View className="flex-1 bg-[#f8fafc]" style={{ paddingTop: insets.top + 12 }}>
      <View className="flex-row items-center justify-between px-4 mb-3">
        <View className="flex-row items-center gap-2">
          <TouchableOpacity onPress={() => router.back()}>
            <X size={18} color="#64748b" />
          </TouchableOpacity>
          <Text className="text-lg font-bold text-slate-800">Compromisos recurrentes</Text>
        </View>
        <TouchableOpacity onPress={openNew} className="bg-indigo-600 px-4 py-2 rounded-xl flex-row items-center gap-1.5">
          <Plus size={14} color="white" />
          <Text className="text-xs font-semibold text-white">Nuevo</Text>
        </TouchableOpacity>
      </View>

      {loadError ? (
        <View className="mx-4 mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2">
          <Text className="text-[11px] text-rose-700">{loadError}</Text>
        </View>
      ) : null}

      <View className="flex-row gap-2 mx-4 mb-3">
        <View className="flex-1 bg-white rounded-xl p-3 border border-slate-100 shadow-sm">
          <Text className="text-[10px] font-medium text-slate-500 mb-0.5">Provisión mensual</Text>
          <Text className="text-sm font-bold text-indigo-600">{formatCurrency(monthly)}</Text>
        </View>
        <View className="flex-1 bg-white rounded-xl p-3 border border-slate-100 shadow-sm">
          <Text className="text-[10px] font-medium text-slate-500 mb-0.5">Ahorrado / objetivo</Text>
          <Text className="text-sm font-bold text-emerald-600">
            {formatCurrency(totalSaved)} / {formatCurrency(totalTarget)}
          </Text>
        </View>
      </View>

      <ScrollView
        className="flex-1 px-4"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              void refresh(true)
            }}
            tintColor="#4f46e5"
          />
        }
      >
        {items.length === 0 ? (
          <View className="bg-white rounded-xl p-6 border border-slate-100 shadow-sm items-center">
            <CalendarClock size={32} color="#cbd5e1" />
            <Text className="text-xs text-slate-400 mt-2 mb-3">Sin compromisos recurrentes</Text>
            <TouchableOpacity onPress={openNew} className="bg-indigo-600 rounded-lg px-4 py-2 flex-row items-center gap-1">
              <Plus size={13} color="white" />
              <Text className="text-xs font-semibold text-white">Crear</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View className="gap-2">
            {items.map((c) => {
              const color = semaforoColors(getRecurringSemaforoColor(c))
              const target = Number(c.target_amount) || 0
              const saved = Number(c.saved_amount) || 0
              const progress = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0
              const perPeriod = contributionPerPeriod(c)
              const semaforo = getRecurringSemaforoColor(c)
              return (
                <View key={c.id} className="bg-white rounded-xl p-3 border shadow-sm" style={{ borderColor: color.border }}>
                  <View className="flex-row items-center gap-2">
                    <View className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color.dot }} />
                    <Text className="flex-1 text-sm font-semibold text-slate-800" numberOfLines={1}>
                      {c.name}
                    </Text>
                    <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: color.bg }}>
                      <Text className="text-[9px] font-semibold" style={{ color: color.text }}>
                        {SEMAFORO_LABEL[semaforo]}
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row items-center mt-1 gap-2">
                    <Text className="text-[10px] text-slate-400">{c.category || "General"}</Text>
                    <Text className="text-[10px] text-slate-300">·</Text>
                    <Text className="text-[10px] text-slate-400">
                      {STATUS_LABEL[c.status]} · vence {formatRecurringDate(c.next_due_date)}
                    </Text>
                  </View>

                  <View className="flex-row items-center gap-2 mt-2">
                    <View className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <View className="h-full rounded-full" style={{ width: `${progress}%`, backgroundColor: color.dot }} />
                    </View>
                    <Text className="text-[9px] text-slate-400 tabular-nums">{progress}%</Text>
                  </View>

                  <View className="flex-row items-center justify-between mt-2">
                    <Text className="text-[10px] text-slate-500">
                      <Text className="font-semibold text-slate-700">{formatCurrency(saved)}</Text> de {formatCurrency(target)}
                    </Text>
                    {c.status === "active" ? (
                      <Text className="text-[10px] text-indigo-500">Aporte: {formatCurrency(perPeriod)}</Text>
                    ) : null}
                  </View>

                  <View className="flex-row items-center gap-2 mt-2.5 pt-2.5 border-t border-slate-100">
                    {c.status === "active" ? (
                      <TouchableOpacity
                        onPress={() => openPay(c)}
                        className="flex-row items-center gap-1 bg-emerald-600 rounded-lg px-2.5 py-1.5"
                      >
                        <CheckCircle2 size={12} color="white" />
                        <Text className="text-[10px] font-semibold text-white">Pagar</Text>
                      </TouchableOpacity>
                    ) : null}
                    <TouchableOpacity
                      onPress={() => toggleStatus(c)}
                      className="flex-row items-center gap-1 bg-slate-100 rounded-lg px-2.5 py-1.5"
                    >
                      {c.status === "paused" ? (
                        <>
                          <Play size={12} color="#475569" />
                          <Text className="text-[10px] font-semibold text-slate-600">Reactivar</Text>
                        </>
                      ) : (
                        <>
                          <Pause size={12} color="#475569" />
                          <Text className="text-[10px] font-semibold text-slate-600">Pausar</Text>
                        </>
                      )}
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => openEdit(c)} className="ml-auto p-1.5">
                      <Pencil size={14} color="#64748b" />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDelete(c)} className="p-1.5">
                      <Trash2 size={14} color="#e11d48" />
                    </TouchableOpacity>
                  </View>
                </View>
              )
            })}
          </View>
        )}
        <View className="h-6" />
      </ScrollView>

      {/* Create / Edit */}
      <Modal visible={modalOpen} animationType="slide" transparent onRequestClose={() => setModalOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} className="flex-1 justify-end">
          <View className="bg-white rounded-t-2xl p-5 border-t border-slate-200 shadow-xl" style={{ paddingBottom: insets.bottom + 20 }}>
            <View className="flex-row items-center justify-between mb-4">
              <Text className="text-base font-semibold text-slate-800">
                {editing ? "Editar compromiso" : "Nuevo compromiso recurrente"}
              </Text>
              <TouchableOpacity onPress={() => setModalOpen(false)}>
                <X size={20} color="#94a3b8" />
              </TouchableOpacity>
            </View>
            <ScrollView className="max-h-96" keyboardShouldPersistTaps="handled">
              <View className="space-y-3">
                <View>
                  <Text className="text-xs font-medium text-slate-600 mb-1">Nombre</Text>
                  <TextInput className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800" placeholder="Ej: Arriendo, seguro, curso..." placeholderTextColor="#94a3b8" value={draft.name} onChangeText={(v) => set("name", v)} />
                </View>
                <View>
                  <Text className="text-xs font-medium text-slate-600 mb-1">Descripción (opcional)</Text>
                  <TextInput className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800" placeholder="Detalle..." placeholderTextColor="#94a3b8" value={draft.description} onChangeText={(v) => set("description", v)} />
                </View>
                <View>
                  <Text className="text-xs font-medium text-slate-600 mb-1">Categoría</Text>
                  <TextInput className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800" placeholder="General" placeholderTextColor="#94a3b8" value={draft.category} onChangeText={(v) => set("category", v)} />
                </View>
                <View className="flex-row gap-3">
                  <View className="flex-1">
                    <Text className="text-xs font-medium text-slate-600 mb-1">Monto objetivo</Text>
                    <TextInput className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800" placeholder="0" placeholderTextColor="#94a3b8" value={draft.target_amount} onChangeText={(v) => set("target_amount", v)} keyboardType="decimal-pad" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-xs font-medium text-slate-600 mb-1">Ahorrado</Text>
                    <TextInput className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800" placeholder="0" placeholderTextColor="#94a3b8" value={draft.saved_amount} onChangeText={(v) => set("saved_amount", v)} keyboardType="decimal-pad" />
                  </View>
                </View>
                <View>
                  <Text className="text-xs font-medium text-slate-600 mb-1">Próximo vencimiento (YYYY-MM-DD)</Text>
                  <TextInput className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800" placeholder="2026-01-31" placeholderTextColor="#94a3b8" value={draft.next_due_date} onChangeText={(v) => set("next_due_date", v)} />
                </View>
                <View>
                  <Text className="text-xs font-medium text-slate-600 mb-1">Frecuencia</Text>
                  <View className="flex-row flex-wrap gap-1.5">
                    {RECURRING_FREQUENCIES.map((f) => (
                      <TouchableOpacity
                        key={f.value}
                        onPress={() => set("frequency", f.value)}
                        className={`px-3 py-1.5 rounded-xl border ${draft.frequency === f.value ? "bg-indigo-600 border-indigo-600" : "bg-white border-slate-200"}`}
                      >
                        <Text className={`text-xs ${draft.frequency === f.value ? "text-white" : "text-slate-600"}`}>{f.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
                {draft.frequency === "custom" ? (
                  <View>
                    <Text className="text-xs font-medium text-slate-600 mb-1">Cada cuántos meses</Text>
                    <TextInput className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800" placeholder="2" placeholderTextColor="#94a3b8" value={draft.custom_months} onChangeText={(v) => set("custom_months", v)} keyboardType="number-pad" />
                  </View>
                ) : null}
                <View>
                  <Text className="text-xs font-medium text-slate-600 mb-1">Frecuencia de aporte</Text>
                  <View className="flex-row gap-1.5">
                    {CONTRIBUTION_FREQUENCIES.map((f) => (
                      <TouchableOpacity
                        key={f.value}
                        onPress={() => set("contribution_frequency", f.value)}
                        className={`px-3 py-1.5 rounded-xl border ${draft.contribution_frequency === f.value ? "bg-indigo-600 border-indigo-600" : "bg-white border-slate-200"}`}
                      >
                        <Text className={`text-xs ${draft.contribution_frequency === f.value ? "text-white" : "text-slate-600"}`}>{f.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>
            </ScrollView>
            <TouchableOpacity onPress={handleSubmit} disabled={submitting} className="h-11 rounded-xl bg-indigo-600 items-center justify-center mt-4">
              {submitting ? <ActivityIndicator color="white" /> : <Text className="text-sm font-semibold text-white">{editing ? "Guardar cambios" : "Crear"}</Text>}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Pay */}
      <Modal visible={!!payTarget} animationType="slide" transparent onRequestClose={() => setPayTarget(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} className="flex-1 justify-end">
          <View className="bg-white rounded-t-2xl p-5 border-t border-slate-200 shadow-xl" style={{ paddingBottom: insets.bottom + 20 }}>
            <View className="flex-row items-center justify-between mb-4">
              <Text className="text-base font-semibold text-slate-800">Registrar pago</Text>
              <TouchableOpacity onPress={() => setPayTarget(null)}>
                <X size={20} color="#94a3b8" />
              </TouchableOpacity>
            </View>
            {payTarget ? (
              <View className="space-y-3">
                <View className="bg-slate-50 rounded-lg px-3 py-2">
                  <Text className="text-xs font-semibold text-slate-700">{payTarget.name}</Text>
                  <Text className="text-[10px] text-slate-500 mt-0.5">
                    Objetivo: {formatCurrency(Number(payTarget.target_amount))} · Ahorrado: {formatCurrency(Number(payTarget.saved_amount))}
                  </Text>
                </View>
                <View>
                  <Text className="text-xs font-medium text-slate-600 mb-1">Fecha del pago (YYYY-MM-DD)</Text>
                  <TextInput className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800" placeholder="2026-01-31" placeholderTextColor="#94a3b8" value={payDate} onChangeText={setPayDate} />
                </View>
                <View className="flex-row items-center justify-between bg-slate-50 rounded-lg px-3 py-2.5">
                  <View className="flex-1 pr-2">
                    <View className="flex-row items-center gap-1">
                      <RefreshCw size={12} color="#4f46e5" />
                      <Text className="text-xs font-medium text-slate-700">Renovar para el próximo ciclo</Text>
                    </View>
                    <Text className="text-[10px] text-slate-400 mt-0.5">
                      Si lo desactivas, el compromiso queda como pagado.
                    </Text>
                  </View>
                  <Switch
                    value={renew}
                    onValueChange={setRenew}
                    trackColor={{ false: "#e2e8f0", true: "#a5b4fc" }}
                    thumbColor={renew ? "#4f46e5" : "#cbd5e1"}
                  />
                </View>
              </View>
            ) : null}
            <TouchableOpacity onPress={confirmPay} disabled={submitting} className="h-11 rounded-xl bg-emerald-600 items-center justify-center mt-4">
              {submitting ? <ActivityIndicator color="white" /> : <Text className="text-sm font-semibold text-white">{renew ? "Registrar y renovar" : "Marcar como pagado"}</Text>}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  )
}
