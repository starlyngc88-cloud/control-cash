package expo.modules.notificationswallet

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import android.content.Intent
import android.provider.Settings

class NotificationsModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("ExpoNotificationsWallet")

        Events("onNotificationReceived")

        OnCreate {
            NotificationEventManager.module = this@NotificationsModule
            android.util.Log.d("KellyCash_WalletManager", "Module auto-registrado en OnCreate")
        }

        OnStartObserving {
            NotificationEventManager.setObserving(true)
            android.util.Log.d("KellyCash_WalletManager", "JS comenzó a observar eventos")
        }

        OnStopObserving {
            NotificationEventManager.setObserving(false)
            android.util.Log.d("KellyCash_WalletManager", "JS dejó de observar eventos")
        }

        Function("isListenerEnabled") {
            val context = appContext.reactContext ?: return@Function false
            val flat = Settings.Secure.getString(
                context.contentResolver,
                "enabled_notification_listeners"
            ) ?: ""
            val targetClass = "expo.modules.notificationswallet.WalletNotificationListener"
            val pkg = context.packageName
            val parts = flat.split(";").map { it.trim() }
            parts.any { entry ->
                entry.contains("$pkg/$targetClass") ||
                entry.contains(targetClass)
            }
        }

        Function("openNotificationSettings") {
            val context = appContext.reactContext ?: return@Function null
            val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            null
        }

        Function("getPendingNotifications") {
            val context = appContext.reactContext ?: return@Function emptyList<Map<String, Any>>()
            WalletCaptureStore.getPending(context)
        }

        Function("ackNotification") { id: String ->
            val context = appContext.reactContext ?: return@Function null
            WalletCaptureStore.ack(context, id)
            null
        }

        Function("clearPendingNotifications") {
            val context = appContext.reactContext ?: return@Function null
            WalletCaptureStore.clear(context)
            null
        }

        AsyncFunction("startListening") {
            NotificationEventManager.module = this@NotificationsModule
        }

        AsyncFunction("stopListening") {
            NotificationEventManager.module = null
        }
    }
}
