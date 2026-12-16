import { View, Text, ScrollView, TouchableOpacity } from "react-native"
import { useRouter } from "expo-router"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import {
  Users,
  PiggyBank,
  Target,
  Wallet,
  CheckCircle2,
  Goal,
  Crosshair,
  ShieldCheck,
  Settings2,
  ArrowLeft,
  ArrowRight,
  LayoutDashboard,
  ListTodo,
  CalendarClock,
  Handshake,
  Building2,
  Layers,
  CreditCard,
} from "lucide-react-native"
import { useLanguage } from "@/i18n"

export default function GuiaScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { dictionary } = useLanguage()
  const g = dictionary.guia

  const steps = [
    {
      id: 1,
      titleKey: "step1Title" as const,
      descKey: "step1Desc" as const,
      icon: Users,
      route: "/personas" as const,
      color: "#3b82f6",
      bg: "#eff6ff",
    },
    {
      id: 2,
      titleKey: "step2Title" as const,
      descKey: "step2Desc" as const,
      icon: PiggyBank,
      route: "/(tabs)/presupuestos" as const,
      color: "#10b981",
      bg: "#ecfdf5",
    },
    {
      id: 3,
      titleKey: "step3Title" as const,
      descKey: "step3Desc" as const,
      icon: Target,
      route: "/(tabs)/presupuestos" as const,
      color: "#8b5cf6",
      bg: "#f5f3ff",
    },
    {
      id: 4,
      titleKey: "step4Title" as const,
      descKey: "step4Desc" as const,
      icon: Wallet,
      route: "/(tabs)/gastos" as const,
      color: "#f59e0b",
      bg: "#fffbeb",
      extras: [
        { labelKey: "irAIngresos" as const, route: "/(tabs)/ingresos" as const },
        { labelKey: "irAGastos" as const, route: "/(tabs)/gastos" as const },
      ],
    },
    {
      id: 5,
      titleKey: "step5Title" as const,
      descKey: "step5Desc" as const,
      icon: CheckCircle2,
      route: "/(tabs)" as const,
      color: "#f43f5e",
      bg: "#fff1f2",
    },
    {
      id: 6,
      titleKey: "step6Title" as const,
      descKey: "step6Desc" as const,
      icon: Goal,
      route: "/(tabs)/hucha" as const,
      color: "#f59e0b",
      bg: "#fffbeb",
    },
    {
      id: 7,
      titleKey: "step7Title" as const,
      descKey: "step7Desc" as const,
      icon: Crosshair,
      route: "/(tabs)/gastos-futuros" as const,
      color: "#f97316",
      bg: "#fff7ed",
    },
    {
      id: 8,
      titleKey: "step8Title" as const,
      descKey: "step8Desc" as const,
      icon: ShieldCheck,
      route: "/(tabs)/compromisos" as const,
      color: "#6366f1",
      bg: "#eef2ff",
    },
    {
      id: 9,
      titleKey: "step9Title" as const,
      descKey: "step9Desc" as const,
      icon: Settings2,
      route: "/(tabs)/ajustes" as const,
      color: "#64748b",
      bg: "#f8fafc",
      extras: [
        { labelKey: "irAPersonalizacion" as const, route: "/personalizacion" as const },
      ],
    },
  ]

  const modules = [
    {
      id: 1,
      titleKey: "module1Title" as const,
      descKey: "module1Desc" as const,
      linkLabelKey: "irADashboard" as const,
      icon: LayoutDashboard,
      route: "/(tabs)" as const,
      color: "#0ea5e9",
      bg: "#f0f9ff",
    },
    {
      id: 2,
      titleKey: "module2Title" as const,
      descKey: "module2Desc" as const,
      linkLabelKey: "irAMisTareas" as const,
      icon: ListTodo,
      route: "/(tabs)/mis-tareas" as const,
      color: "#4f46e5",
      bg: "#eef2ff",
    },
    {
      id: 3,
      titleKey: "module3Title" as const,
      descKey: "module3Desc" as const,
      linkLabelKey: "irARecurrentes" as const,
      icon: CalendarClock,
      route: "/(tabs)/compromisos-recurrentes" as any,
      color: "#10b981",
      bg: "#ecfdf5",
    },
    {
      id: 4,
      titleKey: "module4Title" as const,
      descKey: "module4Desc" as const,
      linkLabelKey: "irAGastos" as const,
      icon: Layers,
      route: "/(tabs)/gastos" as const,
      color: "#f59e0b",
      bg: "#fffbeb",
    },
    {
      id: 5,
      titleKey: "module5Title" as const,
      descKey: "module5Desc" as const,
      linkLabelKey: "irACompromisos" as const,
      icon: Handshake,
      route: "/(tabs)/compromisos" as const,
      color: "#8b5cf6",
      bg: "#f5f3ff",
    },
    {
      id: 6,
      titleKey: "module6Title" as const,
      descKey: "module6Desc" as const,
      linkLabelKey: "irAAjustes" as const,
      icon: Building2,
      route: "/(tabs)/ajustes" as const,
      color: "#06b6d4",
      bg: "#ecfeff",
    },
    {
      id: 7,
      titleKey: "module7Title" as const,
      descKey: "module7Desc" as const,
      linkLabelKey: "irAPersonalizacion" as const,
      icon: Settings2,
      route: "/personalizacion" as const,
      color: "#64748b",
      bg: "#f8fafc",
    },
    {
      id: 8,
      titleKey: "module8Title" as const,
      descKey: "module8Desc" as const,
      linkLabelKey: "irAWallet" as const,
      icon: CreditCard,
      route: "/wallet-capturas" as const,
      color: "#2563eb",
      bg: "#eff6ff",
    },
  ]

  const tips = [
    g.tip1,
    g.tip2,
    g.tip3,
    g.tip4,
    g.tip5,
    g.tip6,
    g.tip7,
    g.tip8,
    g.tip9,
    g.tip10,
    g.tip11,
    g.tip12,
    g.tip13,
  ]

  return (
    <View className="flex-1 bg-[#f8fafc]" style={{ paddingTop: insets.top + 12 }}>
      <View className="flex-row items-center gap-2 px-4 mb-4">
        <TouchableOpacity onPress={() => router.back()} className="size-8 rounded-lg bg-white border border-slate-200 items-center justify-center">
          <ArrowLeft size={16} color="#475569" />
        </TouchableOpacity>
        <View className="flex-1">
          <Text className="text-lg font-bold text-slate-800">{g.title}</Text>
          <Text className="text-[11px] text-slate-500">{g.subtitle}</Text>
        </View>
      </View>

      <ScrollView className="flex-1 px-4" contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}>
        <View className="gap-3">
          {steps.map((step) => {
            const Icon = step.icon
            return (
              <View key={step.id} className="rounded-xl border border-slate-200 p-3" style={{ backgroundColor: step.bg }}>
                <View className="flex-row items-start gap-3">
                  <View className="size-7 rounded-full bg-white border border-slate-200 items-center justify-center shrink-0 mt-0.5">
                    <Text className="text-[11px] font-bold text-slate-500">{step.id}</Text>
                  </View>
                  <View className="flex-1 min-w-0">
                    <View className="flex-row items-center gap-2 mb-1">
                      <Icon size={14} color={step.color} />
                      <Text className="text-sm font-semibold text-slate-800">{g[step.titleKey]}</Text>
                    </View>
                    <Text className="text-[11px] text-slate-500 mb-2 leading-5">{g[step.descKey]}</Text>
                    <View className="flex-row flex-wrap gap-1.5">
                      <TouchableOpacity
                        onPress={() => router.push(step.route)}
                        className="flex-row items-center gap-1 px-2 py-1 rounded-lg bg-white border border-slate-200"
                      >
                        <Text className="text-[10px] font-medium text-slate-600">{g.irAPrefix} {g[step.titleKey].toLowerCase()}</Text>
                        <ArrowRight size={10} color="#64748b" />
                      </TouchableOpacity>
                      {step.extras?.map((extra) => (
                        <TouchableOpacity
                          key={extra.route}
                          onPress={() => router.push(extra.route)}
                          className="flex-row items-center gap-1 px-2 py-1 rounded-lg bg-white border border-slate-200"
                        >
                          <Text className="text-[10px] font-medium text-slate-600">{g[extra.labelKey]}</Text>
                          <ArrowRight size={10} color="#64748b" />
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                </View>
              </View>
            )
          })}
        </View>

        <View className="mt-5">
          <Text className="text-sm font-semibold text-slate-700 mb-1">{g.modulesTitle}</Text>
          <Text className="text-[11px] text-slate-500 mb-3">{g.modulesSubtitle}</Text>
          <View className="gap-3">
            {modules.map((mod) => {
              const Icon = mod.icon
              return (
                <View key={mod.id} className="rounded-xl border border-slate-200 p-3" style={{ backgroundColor: mod.bg }}>
                  <View className="flex-row items-center gap-2 mb-1">
                    <Icon size={14} color={mod.color} />
                    <Text className="text-sm font-semibold text-slate-800">{g[mod.titleKey]}</Text>
                  </View>
                  <Text className="text-[11px] text-slate-500 mb-2 leading-5">{g[mod.descKey]}</Text>
                  <TouchableOpacity
                    onPress={() => router.push(mod.route)}
                    className="flex-row items-center gap-1 px-2 py-1 rounded-lg bg-white border border-slate-200 self-start"
                  >
                    <Text className="text-[10px] font-medium text-slate-600">{g[mod.linkLabelKey]}</Text>
                    <ArrowRight size={10} color="#64748b" />
                  </TouchableOpacity>
                </View>
              )
            })}
          </View>
        </View>

        <View className="mt-4 p-3 rounded-xl bg-slate-100 border border-slate-200">
          <Text className="text-xs font-semibold text-slate-700 mb-1.5">{g.consejos}</Text>
          {tips.map((tip, i) => (
            <Text key={i} className="text-[11px] text-slate-500 leading-5">• {tip}</Text>
          ))}
        </View>

        <View className="h-8" />
      </ScrollView>
    </View>
  )
}
