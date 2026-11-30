import { useCallback, useState } from "react"
import { View, Text, ScrollView, TouchableOpacity, Alert, ActivityIndicator } from "react-native"
import { useFocusEffect, useRouter } from "expo-router"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import {
  ArrowLeft,
  ArrowDownLeft,
  ArrowUpRight,
  Ban,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  CreditCard,
  Inbox,
  RefreshCw,
  Trash2,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react-native"
import { useAuth } from "@/providers/AuthProvider"
import { useLanguage } from "@/i18n"
import { formatCurrency } from "@/utils/format"
import { handleWalletNotification } from "@/services/walletService"
import {
  clearCaptures,
  getCaptures,
  removeCapture,
  updateCapture,
  type WalletCapture,
  type WalletCaptureStatus,
} from "@/services/walletCaptures"

const STATUS: Record<
  WalletCaptureStatus,
  { label: string; bg: string; text: string; icon: LucideIcon }
> = {
  processed: { label: "Registrado", bg: "#ecfdf5", text: "#059669", icon: CheckCircle2 },
  review: { label: "Revisar", bg: "#fffbeb", text: "#d97706", icon: TriangleAlert },
  pending: { label: "Pendiente", bg: "#eff6ff", text: "#2563eb", icon: Clock },
  queued: { label: "En cola", bg: "#f1f5f9", text: "#64748b", icon: Clock },
  error: { label: "Error", bg: "#fff1f2", text: "#e11d48", icon: TriangleAlert },
  ignored: { label: "Ignorado", bg: "#f1f5f9", text: "#64748b", icon: Ban },
}

function formatAmount(amount: number, currency?: string) {
  try {
    return new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: currency || "COP",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount)
  } catch {
    return formatCurrency(amount)
  }
}

function formatWhen(timestamp: number) {
  try {
    return new Date(timestamp).toLocaleString("es-CO", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    })
  } catch {
    return ""
  }
}

export default function WalletCapturasScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { person } = useAuth()
  const { currency } = useLanguage()

  const [captures, setCaptures] = useState<WalletCapture[]>([])
  const [loading, setLoading] = useState(true)
  const [retrying, setRetrying] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  const load = useCallback(async () => {
    setCaptures(await getCaptures())
    setLoading(false)
  }, [])

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load])
  )

  const toggle = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleRetry = async (capture: WalletCapture) => {
    setRetrying(capture.id)
    try {
      const result = await handleWalletNotification(
        capture.title,
        capture.text,
        person?.id,
        currency
      )
      if (!result) {
        await updateCapture(capture.id, {
          status: "error",
          reason: "No se pudo interpretar el monto",
          retries: capture.retries + 1,
        })
      } else {
        await updateCapture(capture.id, {
          status: result.status,
          parsed: result,
          reason: result.error,
          expenseId: result.expenseId,
          incomeId: result.incomeId,
          retries: capture.retries + 1,
        })
      }
      await load()
    } catch {
      Alert.alert("Error", "No se pudo reintentar la captura.")
    } finally {
      setRetrying(null)
    }
  }

  const handleRemove = (capture: WalletCapture) => {
    Alert.alert("Eliminar captura", "Se quitará del historial de capturas.", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: async () => {
          await removeCapture(capture.id)
          await load()
        },
      },
    ])
  }

  const handleClear = () => {
    Alert.alert("Limpiar historial", "Se eliminarán todas las capturas guardadas.", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Limpiar",
        style: "destructive",
        onPress: async () => {
          await clearCaptures()
          try {
            const mod = await import("@/modules/notifications")
            mod.clearPendingNotifications()
          } catch {
            // El módulo nativo solo existe en Android.
          }
          await load()
        },
      },
    ])
  }

  const canRetry = (capture: WalletCapture) =>
    capture.status === "error" || capture.status === "pending" || capture.status === "queued"

  return (
    <View className="flex-1 bg-[#f8fafc]" style={{ paddingTop: insets.top + 12 }}>
      <View className="flex-row items-center gap-2 px-4 mb-4">
        <TouchableOpacity
          onPress={() => router.back()}
          className="size-8 rounded-lg bg-white border border-slate-200 items-center justify-center"
        >
          <ArrowLeft size={16} color="#475569" />
        </TouchableOpacity>
        <View className="flex-1">
          <Text className="text-lg font-bold text-slate-800">Capturas Wallet</Text>
          <Text className="text-[11px] text-slate-500">
            Historial de pagos detectados en tus notificaciones.
          </Text>
        </View>
        {captures.length > 0 && (
          <TouchableOpacity
            onPress={handleClear}
            className="size-8 rounded-lg bg-rose-50 border border-rose-200 items-center justify-center"
          >
            <Trash2 size={14} color="#e11d48" />
          </TouchableOpacity>
        )}
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#4f46e5" />
        </View>
      ) : captures.length === 0 ? (
        <View className="flex-1 items-center justify-center px-8">
          <View className="size-14 rounded-2xl bg-white border border-slate-200 items-center justify-center mb-3">
            <Inbox size={24} color="#cbd5e1" />
          </View>
          <Text className="text-sm font-semibold text-slate-700">Sin capturas todavía</Text>
          <Text className="text-[11px] text-slate-500 text-center mt-1 leading-5">
            Activá el acceso a notificaciones y realizá un pago con Wallet para verlo aquí.
          </Text>
        </View>
      ) : (
        <ScrollView
          className="flex-1 px-4"
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        >
          <View className="gap-2">
            {captures.map((capture) => {
              const config = STATUS[capture.status]
              const StatusIcon = config.icon
              const parsed = capture.parsed
              const isIncome = parsed?.kind === "income"
              const isExpanded = expanded.has(capture.id)

              return (
                <View
                  key={capture.id}
                  className="rounded-xl border border-slate-200 bg-white overflow-hidden"
                >
                  <TouchableOpacity
                    onPress={() => toggle(capture.id)}
                    className="flex-row items-start gap-2.5 p-3"
                  >
                    <View
                      className="size-8 rounded-lg items-center justify-center shrink-0 mt-0.5"
                      style={{ backgroundColor: config.bg }}
                    >
                      <StatusIcon size={15} color={config.text} />
                    </View>

                    <View className="flex-1 min-w-0">
                      <View className="flex-row items-center gap-1.5">
                        <Text className="text-xs font-semibold text-slate-800 truncate flex-1">
                          {parsed?.description || capture.title || "Notificación"}
                        </Text>
                        {isExpanded ? (
                          <ChevronDown size={13} color="#94a3b8" />
                        ) : (
                          <ChevronRight size={13} color="#94a3b8" />
                        )}
                      </View>

                      <View className="flex-row items-center gap-1.5 mt-0.5">
                        <Text className="text-[10px] text-slate-400">
                          {formatWhen(capture.receivedAt)}
                        </Text>
                        <View
                          className="rounded-full px-1.5 py-0.5"
                          style={{ backgroundColor: config.bg }}
                        >
                          <Text
                            className="text-[9px] font-semibold"
                            style={{ color: config.text }}
                          >
                            {config.label}
                          </Text>
                        </View>
                        {parsed && (
                          <View className="flex-row items-center gap-0.5">
                            {isIncome ? (
                              <ArrowDownLeft size={10} color="#059669" />
                            ) : (
                              <ArrowUpRight size={10} color="#e11d48" />
                            )}
                            <Text
                              className={`text-[10px] font-medium ${
                                isIncome ? "text-emerald-600" : "text-rose-600"
                              }`}
                            >
                              {isIncome ? "Ingreso" : "Gasto"}
                            </Text>
                          </View>
                        )}
                      </View>

                      {parsed && (
                        <Text
                          className={`text-sm font-bold tabular-nums mt-1 ${
                            isIncome ? "text-emerald-600" : "text-rose-600"
                          }`}
                        >
                          {isIncome ? "+" : "-"} {formatAmount(parsed.amount, parsed.currency ?? undefined)}
                        </Text>
                      )}

                      {capture.reason && capture.status !== "processed" && (
                        <Text className="text-[10px] text-slate-500 mt-1">{capture.reason}</Text>
                      )}

                      <Text className="text-[9px] text-slate-400 mt-1">
                        {capture.packageName}
                      </Text>
                    </View>
                  </TouchableOpacity>

                  {isExpanded && (
                    <View className="px-3 pb-3">
                      <View className="rounded-lg bg-slate-50 border border-slate-100 p-2.5">
                        <Text className="text-[10px] font-semibold text-slate-500 mb-1">
                          Notificación original
                        </Text>
                        <Text className="text-[11px] text-slate-600 leading-5">
                          {capture.title}
                          {capture.text ? `\n${capture.text}` : ""}
                        </Text>
                        {parsed && (
                          <View className="flex-row flex-wrap gap-x-3 gap-y-0.5 mt-2">
                            <Text className="text-[10px] text-slate-400">
                              Fecha: {parsed.date}
                            </Text>
                            <Text className="text-[10px] text-slate-400">
                              Moneda: {parsed.currency ?? currency}
                            </Text>
                            <Text className="text-[10px] text-slate-400">
                              Confianza: {Math.round(parsed.confidence * 100)}%
                            </Text>
                          </View>
                        )}
                      </View>

                      <View className="flex-row gap-2 mt-2">
                        {canRetry(capture) && (
                          <TouchableOpacity
                            onPress={() => handleRetry(capture)}
                            disabled={retrying === capture.id}
                            className="flex-1 h-9 rounded-lg bg-indigo-600 flex-row items-center justify-center gap-1.5"
                          >
                            {retrying === capture.id ? (
                              <ActivityIndicator size="small" color="white" />
                            ) : (
                              <>
                                <RefreshCw size={12} color="white" />
                                <Text className="text-[11px] font-semibold text-white">
                                  Reintentar
                                </Text>
                              </>
                            )}
                          </TouchableOpacity>
                        )}
                        <TouchableOpacity
                          onPress={() => handleRemove(capture)}
                          className={`h-9 rounded-lg bg-rose-50 border border-rose-200 flex-row items-center justify-center gap-1.5 px-3 ${
                            canRetry(capture) ? "" : "flex-1"
                          }`}
                        >
                          <Trash2 size={12} color="#e11d48" />
                          <Text className="text-[11px] font-semibold text-rose-600">
                            Eliminar
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                </View>
              )
            })}
          </View>

          <View className="flex-row items-center justify-center gap-1.5 mt-4">
            <CreditCard size={11} color="#94a3b8" />
            <Text className="text-[10px] text-slate-400">
              {captures.length} captura{captures.length !== 1 ? "s" : ""} en el historial
            </Text>
          </View>
        </ScrollView>
      )}
    </View>
  )
}
