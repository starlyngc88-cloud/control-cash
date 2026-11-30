package expo.modules.notificationswallet

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * Persistencia local (SharedPreferences) de notificaciones Wallet pendientes de procesar.
 *
 * El listener nativo escribe aquí ANTES de emitir el evento a JS, de modo que si Android
 * mata el proceso o la app estaba cerrada, la captura no se pierde: al abrir la app
 * NotificationsModule.getPendingNotifications() devuelve la cola y JS la procesa.
 */
object WalletCaptureStore {
    private const val PREFS = "kellycash_wallet"
    private const val KEY_PENDING = "pending_notifications"
    private const val MAX_PENDING = 50
    private val lock = Any()

    private fun prefs(context: Context) =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    private fun readArray(context: Context): JSONArray {
        val raw = prefs(context).getString(KEY_PENDING, null) ?: return JSONArray()
        return try {
            JSONArray(raw)
        } catch (e: Exception) {
            JSONArray()
        }
    }

    fun add(
        context: Context,
        id: String,
        title: String,
        text: String,
        packageName: String,
        timestamp: Long
    ) {
        if (id.isEmpty()) return
        synchronized(lock) {
            val array = readArray(context)
            for (i in 0 until array.length()) {
                val item = array.optJSONObject(i) ?: continue
                if (item.optString("id") == id) return
            }
            array.put(
                JSONObject().apply {
                    put("id", id)
                    put("title", title)
                    put("text", text)
                    put("packageName", packageName)
                    put("timestamp", timestamp)
                }
            )
            while (array.length() > MAX_PENDING) array.remove(0)
            prefs(context).edit().putString(KEY_PENDING, array.toString()).apply()
        }
    }

    fun ack(context: Context, id: String) {
        if (id.isEmpty()) return
        synchronized(lock) {
            val array = readArray(context)
            val next = JSONArray()
            for (i in 0 until array.length()) {
                val item = array.optJSONObject(i) ?: continue
                if (item.optString("id") != id) next.put(item)
            }
            prefs(context).edit().putString(KEY_PENDING, next.toString()).apply()
        }
    }

    fun clear(context: Context) {
        synchronized(lock) {
            prefs(context).edit().remove(KEY_PENDING).apply()
        }
    }

    fun getPending(context: Context): List<Map<String, Any>> {
        synchronized(lock) {
            val array = readArray(context)
            val result = ArrayList<Map<String, Any>>(array.length())
            for (i in 0 until array.length()) {
                val item = array.optJSONObject(i) ?: continue
                result.add(
                    mapOf(
                        "id" to item.optString("id"),
                        "title" to item.optString("title"),
                        "text" to item.optString("text"),
                        "packageName" to item.optString("packageName"),
                        "timestamp" to item.optLong("timestamp")
                    )
                )
            }
            return result
        }
    }
}
