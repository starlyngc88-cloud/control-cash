package expo.modules.notificationswallet

import android.os.Bundle
import android.util.Log

object NotificationEventManager {
    private const val TAG = "KellyCash_WalletManager"
    private const val MAX_PENDING = 40

    var module: NotificationsModule? = null
        set(value) {
            field = value
            if (value != null) {
                Log.d(TAG, "Module asignado, procesando ${pendingNotifications.size} notificaciones pendientes")
                flushPending()
            }
        }

    @Volatile
    private var observing = false

    private val pendingNotifications: MutableList<Bundle> =
        java.util.Collections.synchronizedList(mutableListOf())

    /**
     * Llamado desde OnStartObserving/OnStopObserving de JS: mientras nadie escucha,
     * los eventos se encolan para que no se pierdan los que llegan al arrancar la app.
     */
    fun setObserving(value: Boolean) {
        observing = value
        Log.d(TAG, "Observing=$value, pendientes=${pendingNotifications.size}")
        if (value) {
            flushPending()
        }
    }

    fun sendNotification(id: String, title: String, text: String, packageName: String, timestamp: Long) {
        val payload = Bundle().apply {
            putString("id", id)
            putString("title", title)
            putString("text", text)
            putString("packageName", packageName)
            putLong("timestamp", timestamp)
        }

        val currentModule = module
        if (currentModule == null || !observing) {
            enqueue(payload)
            return
        }

        currentModule.sendEvent("onNotificationReceived", payload)
        Log.d(TAG, "Evento enviado a JS: $packageName")
    }

    private fun enqueue(payload: Bundle) {
        synchronized(pendingNotifications) {
            val duplicated = pendingNotifications.any { pending ->
                pending.getString("id") == payload.getString("id") ||
                    (pending.getString("title") == payload.getString("title") &&
                        pending.getString("text") == payload.getString("text") &&
                        pending.getString("packageName") == payload.getString("packageName"))
            }
            if (duplicated) {
                Log.d(TAG, "Notificación ya estaba en cola, se omite: ${payload.getString("packageName")}")
                return
            }
            if (pendingNotifications.size < MAX_PENDING) {
                pendingNotifications.add(payload)
                Log.d(TAG, "Módulo no listo, notificación en cola (${pendingNotifications.size}/$MAX_PENDING): ${payload.getString("packageName")}")
            } else {
                Log.w(TAG, "Cola llena, notificación descartada: ${payload.getString("packageName")}")
            }
        }
    }

    private fun flushPending() {
        val currentModule = module ?: return
        if (!observing) return

        val snapshot: List<Bundle>
        synchronized(pendingNotifications) {
            if (pendingNotifications.isEmpty()) return
            snapshot = ArrayList(pendingNotifications)
            pendingNotifications.clear()
        }

        for (payload in snapshot) {
            currentModule.sendEvent("onNotificationReceived", payload)
            Log.d(TAG, "Evento pendiente enviado a JS: ${payload.getString("packageName")}")
        }
    }
}
