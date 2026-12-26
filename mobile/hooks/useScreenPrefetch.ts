import { useEffect } from "react"
import { useAuth } from "@/providers/AuthProvider"
import { useLanguage } from "@/i18n"
import { prefetchMainScreens } from "@/services/prefetch"

export function useScreenPrefetch() {
  const { user, activeWorkspaceId, contextReady } = useAuth()
  const { currency } = useLanguage()

  useEffect(() => {
    if (!contextReady || !user?.id) return
    let cancel: (() => void) | undefined
    const timer = setTimeout(() => {
      cancel = prefetchMainScreens({ userId: user.id, workspaceId: activeWorkspaceId, currency })
    }, 200)
    return () => {
      clearTimeout(timer)
      cancel?.()
    }
  }, [contextReady, user?.id, activeWorkspaceId, currency])
}
