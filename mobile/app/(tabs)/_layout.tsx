import { useState } from "react"
import { Tabs, useRouter, type Href } from "expo-router"
import { View, Text, TouchableOpacity, Modal, Pressable, Animated, ScrollView, useWindowDimensions } from "react-native"
import { Home, TrendingUp, TrendingDown, PiggyBank, Handshake, Clock, LayoutGrid, LayoutTemplate, ListTodo, BookOpen, Users, Settings, Building2, User, type LucideIcon } from "lucide-react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useAuth } from "@/providers/AuthProvider"

const tabs = [
  { name: "index", title: "Inicio", icon: Home },
  { name: "presupuestos", title: "Presupuesto", icon: LayoutTemplate },
  { name: "ingresos", title: "Ingresos", icon: TrendingUp },
  { name: "gastos", title: "Gastos", icon: TrendingDown },
] as const

const moduleOptions: { name: string; title: string; icon: LucideIcon; route: Href; color: string }[] = [
  { name: "mis-tareas", title: "Mis tareas", icon: ListTodo, route: "/(tabs)/mis-tareas", color: "#4f46e5" },
  { name: "compromisos", title: "Compromisos", icon: Handshake, route: "/(tabs)/compromisos", color: "#8b5cf6" },
  { name: "hucha", title: "Ahorros", icon: PiggyBank, route: "/(tabs)/hucha", color: "#f59e0b" },
  { name: "gastos-futuros", title: "Gastos Futuros", icon: Clock, route: "/(tabs)/gastos-futuros", color: "#06b6d4" },
]

const settingsOptions: { label: string; icon: LucideIcon; route: Href; color: string }[] = [
  { label: "Guía de uso", icon: BookOpen, route: "/guia", color: "#4f46e5" },
  { label: "Personas", icon: Users, route: "/personas", color: "#4f46e5" },
  { label: "Personalización", icon: Settings, route: "/personalizacion", color: "#64748b" },
]

const familiasOption = { label: "Familias", icon: Building2, route: "/familias" as Href, color: "#4f46e5" }

const cuentaOption = { label: "Cuenta", icon: User, route: "/(tabs)/ajustes" as Href, color: "#475569" }

export default function TabsLayout() {
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const router = useRouter()
  const { activeWorkspaceId, isRoot, user } = useAuth()
  const [moreVisible, setMoreVisible] = useState(false)
  const [slideAnim] = useState(() => new Animated.Value(0))

  const settings = isRoot
    ? [...settingsOptions.slice(0, 2), familiasOption, ...settingsOptions.slice(2), cuentaOption]
    : [...settingsOptions, cuentaOption]

  const openMore = () => {
    setMoreVisible(true)
    Animated.spring(slideAnim, { toValue: 1, useNativeDriver: true, damping: 20 }).start()
  }

  const closeMore = () => {
    Animated.timing(slideAnim, { toValue: 0, duration: 150, useNativeDriver: true }).start(() => {
      setMoreVisible(false)
    })
  }

  const go = (route: Href) => {
    closeMore()
    setTimeout(() => router.push(route), 200)
  }

  return (
    <>
      <Tabs
        key={activeWorkspaceId ?? "no-workspace"}
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: "#4f46e5",
          tabBarInactiveTintColor: "#94a3b8",
          tabBarStyle: {
            backgroundColor: "#ffffff",
            borderTopColor: "#e2e8f0",
            borderTopWidth: 1,
            height: 56 + insets.bottom,
            paddingBottom: insets.bottom,
            paddingTop: 6,
          },
          tabBarLabelStyle: {
            fontSize: 10,
            fontWeight: "600",
          },
        }}
      >
        {tabs.map((tab) => (
          <Tabs.Screen
            key={tab.name}
            name={tab.name}
            options={{
              title: tab.title,
              tabBarIcon: ({ color, size }) => <tab.icon size={size} color={color} />,
            }}
          />
        ))}
        <Tabs.Screen name="mis-tareas" options={{ href: null }} />
        <Tabs.Screen name="hucha" options={{ href: null }} />
        <Tabs.Screen name="compromisos" options={{ href: null }} />
        <Tabs.Screen name="gastos-futuros" options={{ href: null }} />
        <Tabs.Screen name="compromisos-recurrentes" options={{ href: null }} />
        <Tabs.Screen name="ajustes" options={{ href: null }} />
        <Tabs.Screen
          name="more"
          options={{
            title: "Menú",
            tabBarButton: () => (
              <TouchableOpacity
                onPress={openMore}
                style={{
                  flex: 1,
                  alignItems: "center",
                  justifyContent: "center",
                  paddingTop: 6,
                }}
              >
                <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: "#4f46e5", alignItems: "center", justifyContent: "center" }}>
                  <LayoutGrid size={16} color="white" />
                </View>
                <Text style={{ fontSize: 10, fontWeight: "600", color: "#94a3b8", marginTop: 2 }}>Menú</Text>
              </TouchableOpacity>
            ),
          }}
        />
      </Tabs>

      <Modal visible={moreVisible} animationType="none" transparent onRequestClose={closeMore}>
        <Pressable onPress={closeMore} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)" }}>
          <Animated.View
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              transform: [{ translateY: slideAnim.interpolate({ inputRange: [0, 1], outputRange: [420, 0] }) }],
            }}
          >
            <Pressable
              onPress={() => {}}
              style={{
                backgroundColor: "white",
                borderTopLeftRadius: 24,
                borderTopRightRadius: 24,
                maxHeight: height * 0.85,
                paddingBottom: insets.bottom + 24,
                paddingTop: 20,
                paddingHorizontal: 20,
              }}
            >
              <View style={{ width: 36, height: 4, backgroundColor: "#e2e8f0", borderRadius: 2, alignSelf: "center", marginBottom: 16 }} />
              <View style={{ marginBottom: 14 }}>
                <Text style={{ fontSize: 18, fontWeight: "700", color: "#1e293b" }}>Menú</Text>
                {user?.email ? <Text style={{ fontSize: 11, color: "#94a3b8", marginTop: 2 }} numberOfLines={1}>{user.email}</Text> : null}
              </View>
              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={{ fontSize: 10, fontWeight: "700", color: "#94a3b8", letterSpacing: 0.6, marginBottom: 8 }}>MÓDULOS</Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 16 }}>
                  {moduleOptions.map((opt) => (
                    <TouchableOpacity
                      key={opt.name}
                      onPress={() => go(opt.route)}
                      style={{
                        width: "48%",
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 10,
                        backgroundColor: "#f8fafc",
                        borderRadius: 14,
                        borderWidth: 1,
                        borderColor: "#f1f5f9",
                        padding: 12,
                      }}
                    >
                      <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: `${opt.color}18`, alignItems: "center", justifyContent: "center" }}>
                        <opt.icon size={18} color={opt.color} />
                      </View>
                      <Text style={{ flex: 1, fontSize: 13, fontWeight: "600", color: "#1e293b" }} numberOfLines={2}>{opt.title}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <Text style={{ fontSize: 10, fontWeight: "700", color: "#94a3b8", letterSpacing: 0.6, marginBottom: 8 }}>AJUSTES Y CUENTA</Text>
                <View style={{ backgroundColor: "#f8fafc", borderRadius: 14, overflow: "hidden", marginBottom: 8 }}>
                  {settings.map((opt, i) => (
                    <TouchableOpacity
                      key={opt.label}
                      onPress={() => go(opt.route)}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        paddingVertical: 12,
                        paddingHorizontal: 12,
                        borderBottomWidth: i < settings.length - 1 ? 1 : 0,
                        borderBottomColor: "#e2e8f0",
                      }}
                    >
                      <View style={{ width: 32, height: 32, borderRadius: 9, backgroundColor: `${opt.color}18`, alignItems: "center", justifyContent: "center", marginRight: 10 }}>
                        <opt.icon size={15} color={opt.color} />
                      </View>
                      <Text style={{ flex: 1, fontSize: 13, fontWeight: "500", color: "#334155" }}>{opt.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
            </Pressable>
          </Animated.View>
        </Pressable>
      </Modal>
    </>
  )
}
