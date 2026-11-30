package expo.modules.notificationswallet

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.util.Log
import java.text.Normalizer

class WalletNotificationListener : NotificationListenerService() {

    companion object {
        private const val TAG = "KellyCash_WalletListener"
        private const val DEDUP_MAX_ENTRIES = 120
        private const val SAME_KEY_WINDOW_MS = 60_000L
        private const val SAME_CONTENT_WINDOW_MS = 10_000L

        // Paquetes de billeteras: se aceptan sin exigir texto de pago.
        private val STRONG_WALLET_PACKAGES = listOf(
            "com.google.android.apps.walletnfcrel",
            "com.google.android.apps.wallet",
            "com.nequi.mobile",
            "com.davivienda.daviplata",
            "com.mercadopago.wallet",
            "com.rappi.wallet"
        )

        // Apps de bancos: se aceptan solo si el texto parece un pago/ingreso real.
        private val BANK_KEYWORDS = listOf(
            "bancolombia",
            "davivienda",
            "bbva",
            "nubank",
            "nu.production",
            "lulo",
            "falabella",
            "scotiabank",
            "itau",
            "colpatria",
            "banco",
            "nequi",
            "daviplata",
            "mercadopago",
            "wallet",
            "rappi"
        )

        private val PAYMENT_KEYWORDS = listOf(
            "pagaste", "pago", "pagado", "compra", "compraste", "cargo", "cobro",
            "debito", "retiro", "transferencia", "transferiste", "enviaste", "envio",
            "recibiste", "recibio", "abono", "abonaste", "ingreso", "deposito",
            "monto", "importe", "total", "consumo", "$", "€"
        )

        private fun normalize(value: String): String =
            Normalizer.normalize(value, Normalizer.Form.NFD)
                .replace(Regex("\\p{InCombiningDiacriticalMarks}+"), "")
                .lowercase()
    }

    // Misma notificación (key + contenido) re-publicada por Android: ignora durante 60s
    private val seenKeyContent: MutableMap<String, Long> =
        java.util.Collections.synchronizedMap(
            object : LinkedHashMap<String, Long>(32, 0.75f, true) {
                override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, Long>): Boolean =
                    size > DEDUP_MAX_ENTRIES
            }
        )

    // Mismo contenido en otra notificación (resumen + detalle): ignora durante 10s
    private val seenContent: MutableMap<String, Long> =
        java.util.Collections.synchronizedMap(
            object : LinkedHashMap<String, Long>(32, 0.75f, true) {
                override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, Long>): Boolean =
                    size > DEDUP_MAX_ENTRIES
            }
        )

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        val packageName = sbn.packageName ?: return
        val notification = sbn.notification ?: return
        if (!isWalletPackage(packageName, notification)) {
            Log.d(TAG, "Notificación ignorada (no es wallet/pago): $packageName")
            return
        }

        val extras = notification.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim() ?: ""
        val text = extractText(notification)
        if (title.isEmpty() && text.isEmpty()) {
            Log.d(TAG, "Notificación ignorada (sin contenido): $packageName")
            return
        }

        val now = System.currentTimeMillis()
        val content = "$title\n$text"

        val keyContentId = "${sbn.key}|$content"
        if (wasRecent(seenKeyContent, keyContentId, now, SAME_KEY_WINDOW_MS)) {
            Log.d(TAG, "Notificación repetida (misma key) ignorada: $packageName")
            return
        }
        if (wasRecent(seenContent, content, now, SAME_CONTENT_WINDOW_MS)) {
            Log.d(TAG, "Notificación repetida (mismo contenido) ignorada: $packageName")
            return
        }
        seenKeyContent[keyContentId] = now
        seenContent[content] = now

        // Id estable para deduplicar entre reinicios y ack desde JS.
        val captureId = "${sbn.key}|${sbn.postTime}"

        // Persistir ANTES de emitir: sobrevive si Android mata el proceso.
        try {
            WalletCaptureStore.add(
                applicationContext,
                captureId,
                title,
                text,
                packageName,
                sbn.postTime
            )
        } catch (e: Exception) {
            Log.w(TAG, "No se pudo persistir la captura: ${e.message}")
        }

        Log.d(TAG, "Notificación CAPTURADA de: $packageName | id=$captureId | title=$title | text=$text")

        NotificationEventManager.sendNotification(
            id = captureId,
            title = title,
            text = text,
            packageName = packageName,
            timestamp = sbn.postTime
        )
    }

    private fun extractText(notification: Notification): String {
        val extras = notification.extras ?: return ""
        val parts = mutableListOf<String>()

        fun addPart(value: CharSequence?) {
            val text = value?.toString()?.trim().orEmpty()
            if (text.isNotEmpty() && !parts.contains(text)) parts.add(text)
        }

        addPart(extras.getCharSequence(Notification.EXTRA_BIG_TEXT))
        addPart(extras.getCharSequence(Notification.EXTRA_TEXT))
        addPart(extras.getCharSequence(Notification.EXTRA_SUB_TEXT))
        addPart(extras.getCharSequence(Notification.EXTRA_INFO_TEXT))
        addPart(extras.getCharSequence(Notification.EXTRA_SUMMARY_TEXT))

        val lines = extras.getCharSequenceArray(Notification.EXTRA_TEXT_LINES)
        if (lines != null) {
            for (line in lines) addPart(line)
        }

        return parts.joinToString(" ")
    }

    private fun wasRecent(map: MutableMap<String, Long>, key: String, now: Long, windowMs: Long): Boolean {
        val last = map[key] ?: return false
        return now - last < windowMs
    }

    private fun isWalletPackage(packageName: String, notification: Notification?): Boolean {
        val pkg = packageName.lowercase()

        if (STRONG_WALLET_PACKAGES.any { pkg.contains(it) }) {
            Log.d(TAG, "Package match (wallet fuerte): $packageName")
            return true
        }

        if (pkg == "com.google.android.gms") {
            val match = hasPaymentContent(notification)
            Log.d(TAG, "Package Google Play Services, payment content=$match: $packageName")
            return match
        }

        if (BANK_KEYWORDS.any { pkg.contains(it) }) {
            val match = hasPaymentContent(notification)
            Log.d(TAG, "Package match (banco), payment content=$match: $packageName")
            return match
        }

        return false
    }

    private fun hasPaymentContent(notification: Notification?): Boolean {
        if (notification == null) return false
        val extras = notification.extras ?: return false
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString() ?: ""
        val text = extractText(notification)
        val combined = normalize("$title $text")
        return PAYMENT_KEYWORDS.any { combined.contains(normalize(it)) }
    }
}
