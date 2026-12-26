import { View, Text, TouchableOpacity, Alert, ScrollView } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useAuth } from "@/providers/AuthProvider"
import WorkspaceSelector from "@/components/WorkspaceSelector"
import { useRouter } from "expo-router"
import Constants from "expo-constants"
import { useLanguage } from "@/i18n"
import { LogOut, User, Mail, ShieldCheck, X } from "lucide-react-native"

export default function AjustesScreen() {
  const insets = useSafeAreaInsets()
  const { user, signOut } = useAuth()
  const router = useRouter()
  const { t } = useLanguage()

  const handleLogout = () => {
    Alert.alert("Cerrar sesión", "¿Estás segura?", [
      { text: "Cancelar", style: "cancel" },
      { text: "Salir", style: "destructive", onPress: async () => {
        await signOut()
        router.replace("/(auth)/login")
      }},
    ])
  }

  return (
    <ScrollView className="flex-1 bg-[#f8fafc]" style={{ paddingTop: insets.top + 12 }}>
      <View className="flex-row items-center gap-2 px-4 mb-4">
        <TouchableOpacity onPress={() => router.back()}><X size={18} color="#64748b" /></TouchableOpacity>
        <Text className="text-lg font-bold text-slate-800">Cuenta</Text>
      </View>

      {/* Profile */}
      <View className="mx-4 bg-white rounded-xl p-4 border border-slate-100 shadow-sm mb-3">
        <View className="flex-row items-center gap-3">
          <View className="size-10 rounded-full bg-indigo-100 items-center justify-center">
            <User size={18} color="#4f46e5" />
          </View>
          <View className="flex-1">
            <Text className="text-sm font-semibold text-slate-800">{user?.email?.split("@")[0] ?? "Usuario"}</Text>
            <Text className="text-[10px] text-slate-400">KellyCash</Text>
          </View>
        </View>
      </View>

      {/* Workspace */}
      <View className="mx-4 mb-3">
        <Text className="text-[10px] font-medium text-slate-400 mb-1.5 ml-1">Espacio de trabajo</Text>
        <WorkspaceSelector />
      </View>

      {/* Info */}
      <View className="mx-4 bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden mb-3">
        <View className="flex-row items-center px-4 py-3 border-b border-slate-100">
          <Mail size={14} color="#64748b" />
          <Text className="text-xs text-slate-600 ml-3 flex-1">{user?.email ?? ""}</Text>
        </View>
        <View className="flex-row items-center px-4 py-3">
          <ShieldCheck size={14} color="#64748b" />
          <Text className="text-xs text-slate-600 ml-3 flex-1">Sesión activa</Text>
          <View className="w-2 h-2 rounded-full bg-emerald-500" />
        </View>
      </View>

      {/* Logout */}
      <View className="mx-4 mb-8">
        <TouchableOpacity onPress={handleLogout} className="flex-row items-center justify-center gap-2 py-3 rounded-xl bg-rose-50 border border-rose-200">
          <LogOut size={14} color="#e11d48" />
          <Text className="text-xs font-semibold text-rose-600">Cerrar sesión</Text>
        </TouchableOpacity>
        <Text className="text-center text-[10px] text-slate-400 mt-2">
          {t("ajustes.version")} {Constants.expoConfig?.version ?? "1.0.0"}
        </Text>
      </View>
    </ScrollView>
  )
}
