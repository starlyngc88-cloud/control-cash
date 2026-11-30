import { requireNativeModule } from "expo-modules-core"

type NotificationEvent = {
  id: string
  title: string
  text: string
  packageName: string
  timestamp: number
}

type NotificationListenerType = {
  addListener(eventName: string, listener: (event: NotificationEvent) => void): { remove: () => void }
  removeListeners(count: number): void
  isListenerEnabled(): boolean
  openNotificationSettings(): void
  getPendingNotifications(): NotificationEvent[]
  ackNotification(id: string): void
  clearPendingNotifications(): void
  startListening(): Promise<void>
  stopListening(): Promise<void>
}

let _module: NotificationListenerType | undefined

function getModule(): NotificationListenerType {
  if (!_module) {
    _module = requireNativeModule<NotificationListenerType>("ExpoNotificationsWallet")
  }
  return _module!
}

export function isListenerEnabled(): boolean {
  try {
    return getModule().isListenerEnabled()
  } catch (e) {
    console.warn("[KellyCash] isListenerEnabled failed:", e)
    return false
  }
}

export function openNotificationSettings(): void {
  try {
    getModule().openNotificationSettings()
  } catch (e) {
    console.warn("[KellyCash] openNotificationSettings failed:", e)
    throw e
  }
}

export function getPendingNotifications(): NotificationEvent[] {
  try {
    return getModule().getPendingNotifications() ?? []
  } catch (e) {
    console.warn("[KellyCash] getPendingNotifications failed:", e)
    return []
  }
}

export function ackNotification(id: string): void {
  try {
    getModule().ackNotification(id)
  } catch (e) {
    console.warn("[KellyCash] ackNotification failed:", e)
  }
}

export function clearPendingNotifications(): void {
  try {
    getModule().clearPendingNotifications()
  } catch (e) {
    console.warn("[KellyCash] clearPendingNotifications failed:", e)
  }
}

export async function startListening(): Promise<void> {
  return getModule().startListening()
}

export async function stopListening(): Promise<void> {
  return getModule().stopListening()
}

export function addNotificationListener(
  listener: (event: NotificationEvent) => void
): { remove: () => void } {
  const subscription = getModule().addListener("onNotificationReceived", listener)
  return subscription
}

export type { NotificationEvent }
