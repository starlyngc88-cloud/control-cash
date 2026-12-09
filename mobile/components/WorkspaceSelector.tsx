import { useState } from "react"
import { View, Text, TouchableOpacity, Modal, Pressable, Alert, ActivityIndicator } from "react-native"
import { Building2, Briefcase, User, ChevronDown, Check } from "lucide-react-native"
import type { LucideIcon } from "lucide-react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useAuth } from "@/providers/AuthProvider"
import type { WorkspaceKind } from "@/types/database"

const KIND_ICON: Record<WorkspaceKind, LucideIcon> = {
  family: User,
  business: Briefcase,
  personal: Building2,
}

export default function WorkspaceSelector() {
  const insets = useSafeAreaInsets()
  const { workspaces, activeWorkspace, switchWorkspace } = useAuth()
  const [open, setOpen] = useState(false)
  const [switching, setSwitching] = useState<string | null>(null)

  if (!activeWorkspace) return null

  const ActiveIcon = KIND_ICON[activeWorkspace.kind] ?? Building2
  const multi = workspaces.length > 1

  const handleSelect = async (id: string) => {
    if (id === activeWorkspace.id) {
      setOpen(false)
      return
    }
    setSwitching(id)
    const error = await switchWorkspace(id)
    setSwitching(null)
    if (error) {
      Alert.alert("Error", error)
      return
    }
    setOpen(false)
  }

  return (
    <>
      <TouchableOpacity
        onPress={() => (multi ? setOpen(true) : undefined)}
        activeOpacity={multi ? 0.7 : 1}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          alignSelf: "flex-start",
          backgroundColor: "white",
          borderWidth: 1,
          borderColor: "#e2e8f0",
          borderRadius: 999,
          paddingHorizontal: 10,
          paddingVertical: 6,
          maxWidth: "100%",
        }}
      >
        <View style={{ width: 20, height: 20, borderRadius: 6, backgroundColor: "#eef2ff", alignItems: "center", justifyContent: "center" }}>
          <ActiveIcon size={12} color="#4f46e5" />
        </View>
        <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: "600", color: "#334155", maxWidth: 180 }}>
          {activeWorkspace.name}
        </Text>
        {multi && <ChevronDown size={13} color="#94a3b8" />}
      </TouchableOpacity>

      <Modal visible={open} animationType="fade" transparent onRequestClose={() => setOpen(false)}>
        <Pressable onPress={() => setOpen(false)} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)" }}>
          <Pressable
            onPress={() => {}}
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              backgroundColor: "white",
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              paddingBottom: insets.bottom + 20,
              paddingTop: 20,
              paddingHorizontal: 20,
            }}
          >
            <View style={{ width: 36, height: 4, backgroundColor: "#e2e8f0", borderRadius: 2, alignSelf: "center", marginBottom: 16 }} />
            <Text style={{ fontSize: 16, fontWeight: "700", color: "#1e293b", marginBottom: 12 }}>
              Cambiar de espacio
            </Text>
            <View style={{ gap: 4 }}>
              {workspaces.map((ws) => {
                const Icon = KIND_ICON[ws.kind] ?? Building2
                const active = ws.id === activeWorkspace.id
                return (
                  <TouchableOpacity
                    key={ws.id}
                    onPress={() => handleSelect(ws.id)}
                    disabled={switching !== null}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      paddingVertical: 12,
                      paddingHorizontal: 12,
                      borderRadius: 12,
                      backgroundColor: active ? "#eef2ff" : "transparent",
                    }}
                  >
                    <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: "#f1f5f9", alignItems: "center", justifyContent: "center", marginRight: 12 }}>
                      <Icon size={18} color="#4f46e5" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontWeight: "600", color: "#1e293b" }} numberOfLines={1}>
                        {ws.name}
                      </Text>
                      <Text style={{ fontSize: 11, color: "#94a3b8" }}>
                        {ws.currency === "EUR" ? "Euros" : "Pesos"} · {ws.kind === "business" ? "Empresa" : ws.kind === "personal" ? "Personal" : "Familia"}
                      </Text>
                    </View>
                    {switching === ws.id ? (
                      <ActivityIndicator color="#4f46e5" />
                    ) : active ? (
                      <Check size={18} color="#4f46e5" />
                    ) : null}
                  </TouchableOpacity>
                )
              })}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  )
}
