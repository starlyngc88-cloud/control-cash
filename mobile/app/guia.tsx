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

const steps = [
  {
    id: 1,
    title: "Crear personas",
    desc: "Registra a cada persona que administrará dinero en la app. Son los participantes del control compartido.",
    icon: Users,
    route: "/personas" as const,
    color: "#3b82f6",
    bg: "#eff6ff",
  },
  {
    id: 2,
    title: "Crear plantilla de presupuesto",
    desc: "Define una plantilla con los rubros (categorías) en los que se gasta: Comida, Transporte, Servicios, etc. Esta plantilla será la base de cada mes.",
    icon: PiggyBank,
    route: "/(tabs)/presupuestos" as const,
    color: "#10b981",
    bg: "#ecfdf5",
  },
  {
    id: 3,
    title: "Generar un mes",
    desc: "Dentro de la plantilla, genera un mes financiero (ej: Agosto 2026). La app copia automáticamente los rubros con sus montos asignados y te sugiere provisionar tus compromisos recurrentes.",
    icon: Target,
    route: "/(tabs)/presupuestos" as const,
    color: "#8b5cf6",
    bg: "#f5f3ff",
  },
  {
    id: 4,
    title: "Agregar ingresos y gastos",
    desc: "Registra ingresos y gastos asignándolos a una persona. Los gastos pueden asociarse a un rubro del presupuesto mensual, asumirse del disponible para gastar o pagarse desde una hucha.",
    icon: Wallet,
    route: "/(tabs)/gastos" as const,
    color: "#f59e0b",
    bg: "#fffbeb",
    extras: [
      { label: "Ir a Ingresos", route: "/(tabs)/ingresos" as const },
      { label: "Ir a Gastos", route: "/(tabs)/gastos" as const },
    ],
  },
  {
    id: 5,
    title: "Monitorear el dashboard",
    desc: "El Dashboard en Inicio muestra pestañas de Calendario, Alertas, Análisis y Actividad. Consulta cuánto has gastado vs lo presupuestado y el saldo disponible.",
    icon: CheckCircle2,
    route: "/(tabs)" as const,
    color: "#f43f5e",
    bg: "#fff1f2",
  },
  {
    id: 6,
    title: "Ahorra con La Hucha",
    desc: "Crea metas de ahorro (huchas) y regístrale movimientos. Agrúpalas por categoría para organizar tus propósitos: fondo de emergencia, viaje, estudios, etc.",
    icon: Goal,
    route: "/(tabs)/hucha" as const,
    color: "#f59e0b",
    bg: "#fffbeb",
  },
  {
    id: 7,
    title: "Planifica Gastos Futuros",
    desc: "Registra gastos que sabes que vendrán (seguros, impuestos, cumpleaños). El planificador te calcula cuánto ahorrar por mes para alcanzar la meta a tiempo.",
    icon: Crosshair,
    route: "/(tabs)/gastos-futuros" as const,
    color: "#f97316",
    bg: "#fff7ed",
  },
  {
    id: 8,
    title: "Controla tus Compromisos",
    desc: "Administra deudas grandes (carro, casa, moto) con pagos y abono a capital. Asícialos a un rubro presupuestal y dale seguimiento al progreso de pago.",
    icon: ShieldCheck,
    route: "/(tabs)/compromisos" as const,
    color: "#6366f1",
    bg: "#eef2ff",
  },
  {
    id: 9,
    title: "Personaliza tu experiencia",
    desc: "Elige entre estilo Estándar o Caribe, cambia la moneda (COP/EUR) y gestiona tu espacio de trabajo desde Ajustes. Si eres admin root, administra familias, usuarios y miembros.",
    icon: Settings2,
    route: "/(tabs)/ajustes" as const,
    color: "#64748b",
    bg: "#f8fafc",
    extras: [
      { label: "Ir a Configuración", route: "/personalizacion" as const },
    ],
  },
]

const modules = [
  {
    id: 1,
    title: "Dashboard por pestañas",
    desc: "En Inicio cambia entre Calendario, Alertas, Análisis y Actividad, y usa los accesos rápidos para registrar un Gasto, Ingreso, Wallet o Tarea. Filtra por período y espacio de trabajo.",
    icon: LayoutDashboard,
    route: "/(tabs)" as const,
    color: "#0ea5e9",
    bg: "#f0f9ff",
  },
  {
    id: 2,
    title: "Mis tareas",
    desc: "Crea tareas con estado (pendiente, en progreso, completada), prioridad y categoría. Entra desde el menú Más o el acceso rápido del Dashboard.",
    icon: ListTodo,
    route: "/(tabs)/mis-tareas" as const,
    color: "#4f46e5",
    bg: "#eef2ff",
  },
  {
    id: 3,
    title: "Compromisos recurrentes",
    desc: "Programa gastos que se repiten (mensual, trimestral, semestral, anual o personalizado). Define cada cuánto aportas, revisa el semáforo y el calendario, y paga o pausa cada compromiso.",
    icon: CalendarClock,
    route: "/(tabs)/compromisos-recurrentes" as any,
    color: "#10b981",
    bg: "#ecfdf5",
  },
  {
    id: 4,
    title: "Gastos y disponible",
    desc: "Cambia entre las vistas por categoría, disponible para gastar, hucha y Wallet desde las pestañas de Gastos. Cada gasto puede salir de un rubro, del disponible o de una hucha.",
    icon: Layers,
    route: "/(tabs)/gastos" as const,
    color: "#f59e0b",
    bg: "#fffbeb",
  },
  {
    id: 5,
    title: "Compromisos",
    desc: "Gestiona deudas con pagos, abonos a capital y tabla de amortización (francesa o desde cuota). Registra cada pago o genera el gasto asociado.",
    icon: Handshake,
    route: "/(tabs)/compromisos" as const,
    color: "#8b5cf6",
    bg: "#f5f3ff",
  },
  {
    id: 6,
    title: "Espacios de trabajo",
    desc: "Toca el selector en la cabecera de Inicio o en Ajustes para cambiar entre espacios de familia, negocio o personal.",
    icon: Building2,
    route: "/(tabs)/ajustes" as const,
    color: "#06b6d4",
    bg: "#ecfeff",
  },
  {
    id: 7,
    title: "Capturas Wallet",
    desc: "Revisa las notificaciones de Wallet capturadas, verifica su estado y confírmalas para convertirlas en gastos o ingresos.",
    icon: CreditCard,
    route: "/wallet-capturas" as const,
    color: "#2563eb",
    bg: "#eff6ff",
  },
  {
    id: 8,
    title: "Ajustes y seguridad",
    desc: "Gestiona tu espacio de trabajo, revisa los accesos a todos los módulos, cierra sesión y cambia tu contraseña cuando quieras.",
    icon: Settings2,
    route: "/(tabs)/ajustes" as const,
    color: "#64748b",
    bg: "#f8fafc",
  },
]

const tips = [
  "Las personas deben crearse antes de registrar ingresos o gastos.",
  "La plantilla de presupuesto puede tener tantos rubros como necesites.",
  "Puedes generar varios meses desde una misma plantilla.",
  "Al generar un mes, la app te sugiere incluir tus compromisos recurrentes como provisión.",
  "Los gastos se pueden asignar a un rubro, asumirlos del disponible o pagarlos desde una hucha.",
  "Todo se puede editar o eliminar con los botones al lado de cada registro.",
  "Usa La Hucha para separar dinero de metas específicas, no solo para ahorrar sin rumbo.",
  "Los Gastos Futuros con fecha cercana se marcan en rojo para que no se te pasen.",
  "En Compromisos, cada pago registra el monto total y el abono a capital por separado.",
  "Toca el botón + del menú inferior (Más) para llegar a Mis tareas, Compromisos recurrentes, Hucha, Compromisos, Gastos Futuros y Ajustes.",
  "Cambia el estilo y la moneda desde Configuración para que la app se sienta tuya.",
]

export default function GuiaScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()

  return (
    <View className="flex-1 bg-[#f8fafc]" style={{ paddingTop: insets.top + 12 }}>
      <View className="flex-row items-center gap-2 px-4 mb-4">
        <TouchableOpacity onPress={() => router.back()} className="size-8 rounded-lg bg-white border border-slate-200 items-center justify-center">
          <ArrowLeft size={16} color="#475569" />
        </TouchableOpacity>
        <View className="flex-1">
          <Text className="text-lg font-bold text-slate-800">Guía de uso</Text>
          <Text className="text-[11px] text-slate-500">Sigue estos pasos en orden para empezar a usar KellyCash.</Text>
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
                      <Text className="text-sm font-semibold text-slate-800">{step.title}</Text>
                    </View>
                    <Text className="text-[11px] text-slate-500 mb-2 leading-5">{step.desc}</Text>
                    <View className="flex-row flex-wrap gap-1.5">
                      <TouchableOpacity
                        onPress={() => router.push(step.route)}
                        className="flex-row items-center gap-1 px-2 py-1 rounded-lg bg-white border border-slate-200"
                      >
                        <Text className="text-[10px] font-medium text-slate-600">Ir a {step.title.toLowerCase()}</Text>
                        <ArrowRight size={10} color="#64748b" />
                      </TouchableOpacity>
                      {step.extras?.map((extra) => (
                        <TouchableOpacity
                          key={extra.route}
                          onPress={() => router.push(extra.route)}
                          className="flex-row items-center gap-1 px-2 py-1 rounded-lg bg-white border border-slate-200"
                        >
                          <Text className="text-[10px] font-medium text-slate-600">{extra.label}</Text>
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
          <Text className="text-sm font-semibold text-slate-700 mb-1">Módulos</Text>
          <Text className="text-[11px] text-slate-500 mb-3">Conoce las secciones que complementan tu control financiero.</Text>
          <View className="gap-3">
            {modules.map((mod) => {
              const Icon = mod.icon
              return (
                <View key={mod.id} className="rounded-xl border border-slate-200 p-3" style={{ backgroundColor: mod.bg }}>
                  <View className="flex-row items-center gap-2 mb-1">
                    <Icon size={14} color={mod.color} />
                    <Text className="text-sm font-semibold text-slate-800">{mod.title}</Text>
                  </View>
                  <Text className="text-[11px] text-slate-500 mb-2 leading-5">{mod.desc}</Text>
                  <TouchableOpacity
                    onPress={() => router.push(mod.route)}
                    className="flex-row items-center gap-1 px-2 py-1 rounded-lg bg-white border border-slate-200 self-start"
                  >
                    <Text className="text-[10px] font-medium text-slate-600">Ir a {mod.title.toLowerCase()}</Text>
                    <ArrowRight size={10} color="#64748b" />
                  </TouchableOpacity>
                </View>
              )
            })}
          </View>
        </View>

        <View className="mt-4 p-3 rounded-xl bg-slate-100 border border-slate-200">
          <Text className="text-xs font-semibold text-slate-700 mb-1.5">Consejos</Text>
          {tips.map((tip, i) => (
            <Text key={i} className="text-[11px] text-slate-500 leading-5">• {tip}</Text>
          ))}
        </View>

        <View className="h-8" />
      </ScrollView>
    </View>
  )
}
