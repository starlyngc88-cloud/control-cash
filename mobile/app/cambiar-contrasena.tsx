import { useState } from "react"
import { View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, Alert, ActivityIndicator, ScrollView } from "react-native"
import { useRouter } from "expo-router"
import { KeyRound } from "lucide-react-native"
import { useAuth } from "@/providers/AuthProvider"

export default function CambiarContrasenaScreen() {
  const router = useRouter()
  const { updatePassword, markPasswordChanged, signOut } = useAuth()
  const [password, setPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async () => {
    setError(null)
    if (password.length < 6) {
      setError("La contraseña debe tener al menos 6 caracteres.")
      return
    }
    if (password !== confirm) {
      setError("Las contraseñas no coinciden.")
      return
    }
    setLoading(true)
    const res = await updatePassword(password)
    if (res.error) {
      setLoading(false)
      setError(res.error)
      return
    }
    try {
      await markPasswordChanged()
      router.replace("/(tabs)")
    } catch {
      setError("No se pudo guardar el cambio. Intenta de nuevo.")
      setLoading(false)
    }
  }

  const handleLogout = () => {
    Alert.alert("Cerrar sesión", "¿Estás segura?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Salir",
        style: "destructive",
        onPress: async () => {
          await signOut()
          router.replace("/(auth)/login")
        },
      },
    ])
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1, backgroundColor: "#f8fafc" }}
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingHorizontal: 24 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ alignItems: "center", marginBottom: 24 }}>
          <View style={{ width: 56, height: 56, borderRadius: 16, backgroundColor: "#eef2ff", alignItems: "center", justifyContent: "center", marginBottom: 16 }}>
            <KeyRound size={26} color="#4f46e5" />
          </View>
          <Text style={{ fontSize: 20, fontWeight: "bold", color: "#1e293b" }}>Cambia tu contraseña</Text>
          <Text style={{ fontSize: 13, color: "#94a3b8", marginTop: 6, textAlign: "center" }}>
            Por seguridad, debes reemplazar la contraseña temporal antes de continuar.
          </Text>
        </View>

        <View style={{ backgroundColor: "white", borderRadius: 16, padding: 24, borderWidth: 1, borderColor: "#f1f5f9" }}>
          <View style={{ gap: 16 }}>
            <View>
              <Text style={{ fontSize: 12, fontWeight: "500", color: "#475569", marginBottom: 6 }}>Nueva contraseña</Text>
              <TextInput
                style={{ height: 44, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: "#e2e8f0", backgroundColor: "white", fontSize: 14, color: "#1e293b" }}
                placeholder="••••••••"
                placeholderTextColor="#94a3b8"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
              />
            </View>

            <View>
              <Text style={{ fontSize: 12, fontWeight: "500", color: "#475569", marginBottom: 6 }}>Confirmar contraseña</Text>
              <TextInput
                style={{ height: 44, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: "#e2e8f0", backgroundColor: "white", fontSize: 14, color: "#1e293b" }}
                placeholder="••••••••"
                placeholderTextColor="#94a3b8"
                value={confirm}
                onChangeText={setConfirm}
                secureTextEntry
                returnKeyType="go"
                onSubmitEditing={handleSubmit}
              />
            </View>

            {error ? (
              <Text style={{ fontSize: 12, color: "#e11d48" }}>{error}</Text>
            ) : null}

            <TouchableOpacity
              onPress={handleSubmit}
              disabled={loading}
              style={{ height: 44, borderRadius: 12, backgroundColor: loading ? "#a5b4fc" : "#4f46e5", alignItems: "center", justifyContent: "center", marginTop: 8 }}
            >
              {loading ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text style={{ fontSize: 14, fontWeight: "600", color: "white" }}>Guardar y continuar</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity onPress={handleLogout} style={{ alignItems: "center", marginTop: 4 }}>
              <Text style={{ fontSize: 12, color: "#64748b", fontWeight: "500" }}>Cerrar sesión</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
