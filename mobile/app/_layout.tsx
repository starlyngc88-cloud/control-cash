import "../global.css"
import { Slot, usePathname, useRouter, useSegments } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { AuthProvider, useAuth } from "@/providers/AuthProvider"
import { UpdateProvider } from "@/providers/UpdateProvider"
import { useWalletNotifications } from "@/hooks/useWalletNotifications"
import { useScreenPrefetch } from "@/hooks/useScreenPrefetch"
import { LanguageProvider } from "@/i18n"
import { CashflowFilterProvider } from "@/contexts/CashflowFilterContext"
import { useEffect } from "react"
import { View, ActivityIndicator, Platform, PermissionsAndroid } from "react-native"
import { SafeAreaProvider } from "react-native-safe-area-context"
import { GestureHandlerRootView } from "react-native-gesture-handler"

function RootLayoutNav() {
  const { user, loading, mustChangePassword } = useAuth()
  const segments = useSegments()
  const pathname = usePathname()
  const router = useRouter()

  useWalletNotifications()
  useScreenPrefetch()

  useEffect(() => {
    if (Platform.OS === "android" && Platform.Version >= 33) {
      PermissionsAndroid.request("android.permission.POST_NOTIFICATIONS").catch(() => {})
    }
  }, [])

  useEffect(() => {
    if (loading) return

    const inAuthGroup = segments[0] === "(auth)"
    const atRootIndex = pathname === "/"
    const atChangePassword = pathname === "/cambiar-contrasena"

    if (user && mustChangePassword && !atChangePassword) {
      router.replace("/cambiar-contrasena" as any)
    } else if (user && !mustChangePassword && atChangePassword) {
      router.replace("/(tabs)")
    } else if (user && atRootIndex) {
      router.replace("/(tabs)")
    } else if (!user && !inAuthGroup) {
      router.replace("/(auth)/login")
    }
  }, [user, loading, mustChangePassword, segments, pathname, router])

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#4f46e5" />
      </View>
    )
  }

  return <Slot />
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <UpdateProvider>
          <AuthProvider>
            <LanguageProvider>
              <CashflowFilterProvider>
                <StatusBar style="dark" />
                <RootLayoutNav />
              </CashflowFilterProvider>
            </LanguageProvider>
          </AuthProvider>
        </UpdateProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
