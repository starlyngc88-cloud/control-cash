import { useEffect, useRef, useState } from "react"
import { Alert, AppState, type AppStateStatus } from "react-native"
import { handleWalletNotification } from "@/services/walletService"
import { useAuth } from "@/providers/AuthProvider"
import { useLanguage } from "@/i18n"

const DEBUG = typeof __DEV__ !== "undefined" ? __DEV__ : true

function log(msg: string, data?: unknown) {
  if (DEBUG) console.log(`[KellyCash][Wallet][Hook] ${msg}`, data ?? "")
}

const KNOWN_WALLET_PACKAGES = [
  "com.google.android.apps.walletnfcrel",
  "com.google.android.apps.wallet",
  "com.nequi.mobile",
  "com.davivienda.daviplata",
  "com.mercadopago.wallet",
  "com.rappi.wallet",
]

const GENERIC_KEYWORDS = ["wallet", "nequi", "daviplata", "mercadopago", "rappi"]

// Paquetes solo válidos si la moneda configurada es COP (Nequi es de otro país)
const COP_ONLY_PACKAGES = ["com.nequi.mobile"]

// Ventana para ignorar la misma notificación recibida más de una vez
const SEEN_WINDOW_MS = 10_000

type WalletEvent = {
  title: string
  text: string
  packageName: string
  timestamp?: number
}

function isWalletPackage(pkg: string): boolean {
  const lower = pkg.toLowerCase()

  if (KNOWN_WALLET_PACKAGES.some((known) => lower.includes(known))) return true
  if (GENERIC_KEYWORDS.some((kw) => lower.includes(kw))) return true

  if (lower === "com.google.android.gms") return false

  return false
}

export function useWalletNotifications() {
  const { person } = useAuth()
  const { currency } = useLanguage()
  const listenerRef = useRef<{ remove: () => void } | null>(null)
  const [listenerEnabled, setListenerEnabled] = useState<boolean | null>(null)
  const personIdRef = useRef(person?.id)
  const currencyRef = useRef(currency)
  const startedRef = useRef(false)
  const seenRef = useRef<Map<string, number>>(new Map())
  const pendingRef = useRef<WalletEvent[]>([])

  useEffect(() => {
    personIdRef.current = person?.id
  }, [person?.id])

  useEffect(() => {
    currencyRef.current = currency
  }, [currency])

  function isDuplicateContent(event: WalletEvent): boolean {
    const fingerprint = `${event.packageName}|${event.title}|${event.text}`
    const now = Date.now()
    const seen = seenRef.current
    for (const [key, ts] of seen) {
      if (now - ts > 60_000) seen.delete(key)
    }
    const last = seen.get(fingerprint)
    if (last !== undefined && now - last < SEEN_WINDOW_MS) return true
    seen.set(fingerprint, now)
    return false
  }

  async function callService(event: WalletEvent, personId?: string) {
    try {
      const result = await handleWalletNotification(event.title, event.text, personId)

      if (!result) {
        log("No se pudo parsear la notificación", { title: event.title, text: event.text })
        if (DEBUG) {
          Alert.alert(
            "Wallet: parse fallido",
            `No se pudo extraer el monto de la notificación.\n\nTítulo: ${event.title}\nTexto: ${event.text}`,
            [{ text: "OK" }]
          )
        }
        return
      }

      if (result.status === "error") {
        log("Error al crear gasto desde wallet", { error: result.error })
        Alert.alert(
          "Pago Wallet",
          `No se pudo registrar el pago automáticamente.\n\n${result.error}`,
          [{ text: "OK" }]
        )
        return
      }

      log("Gasto creado exitosamente desde wallet", {
        expenseId: result.expenseId,
        amount: result.amount,
        description: result.description,
      })
    } catch (err) {
      log("Error inesperado procesando notificación wallet", err)
      Alert.alert(
        "Wallet: error",
        `Error inesperado al procesar el pago.\n\n${err instanceof Error ? err.message : "Error desconocido"}`,
        [{ text: "OK" }]
      )
    }
  }

  async function handleEvent(event: WalletEvent, fromQueue = false) {
    log("Notificación NATIVA recibida", {
      packageName: event.packageName,
      title: event.title,
      text: event.text,
    })

    const pkg = (event.packageName || "").toLowerCase()

    if (!isWalletPackage(pkg)) {
      log("Notificación ignorada (no es wallet):", event.packageName)
      return
    }

    if (currencyRef.current !== "COP" && COP_ONLY_PACKAGES.some((p) => pkg.includes(p))) {
      log("Notificación de Nequi ignorada: la moneda configurada no es COP")
      return
    }

    if (!fromQueue && isDuplicateContent(event)) {
      log("Notificación duplicada ignorada (misma en los últimos 10s)")
      return
    }

    log("Notificación de wallet CAPTURADA, procesando...", {
      title: event.title,
      text: event.text,
      package: event.packageName,
    })

    const currentPersonId = personIdRef.current
    if (!currentPersonId) {
      // No se descarta: se encola hasta que la persona esté disponible
      pendingRef.current.push(event)
      if (pendingRef.current.length > 10) pendingRef.current.shift()
      log("Sin person ID, notificación en cola temporal")
      return
    }

    await callService(event, currentPersonId)
  }

  // Procesa lo que quedó en cola cuando la persona ya está disponible
  useEffect(() => {
    if (!person?.id) return
    if (pendingRef.current.length === 0) return
    const queue = pendingRef.current.splice(0, pendingRef.current.length)
    log(`Procesando ${queue.length} notificación(es) en cola`)
    for (const event of queue) {
      void handleEvent(event, true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [person?.id])

  useEffect(() => {
    let cancelled = false
    let addedListener = false

    async function setup() {
      if (startedRef.current) return
      try {
        const mod = await import("@/modules/notifications")
          .then((m) => m)
          .catch(() => null)

        if (cancelled) return

        if (!mod) {
          log("Módulo de notificaciones no disponible (nativo no compilado)")
          setListenerEnabled(null)
          return
        }

        const enabled = mod.isListenerEnabled()
        log("Notification listener habilitado:", enabled)
        setListenerEnabled(enabled)

        if (!enabled) {
          log("Notification listener no está habilitado. El usuario debe activarlo en Settings.")
          return
        }

        await mod.startListening()
        if (cancelled) return
        log("Notification listener iniciado, escuchando notificaciones...")

        // Evita doble listener si el efecto se ejecuta dos veces (p.ej. StrictMode)
        listenerRef.current?.remove()
        listenerRef.current = mod.addNotificationListener(async (event) => {
          try {
            await handleEvent(event as WalletEvent)
          } catch (err) {
            log("Error inesperado procesando notificación wallet", err)
            Alert.alert(
              "Wallet: error",
              `Error inesperado al procesar el pago.\n\n${err instanceof Error ? err.message : "Error desconocido"}`,
              [{ text: "OK" }]
            )
          }
        })
        addedListener = true
        startedRef.current = true
        log("Notification listener configurado, escuchando notificaciones...")
      } catch (err) {
        log("Error al configurar notification listener", err)
        startedRef.current = false
      } finally {
        if (cancelled && addedListener) {
          listenerRef.current?.remove()
          listenerRef.current = null
          addedListener = false
        }
      }
    }

    void setup()

    // Si el usuario activa el permiso de notificaciones con la app abierta, se re-intenta
    const appStateSub = AppState.addEventListener("change", (state: AppStateStatus) => {
      if (state === "active" && !startedRef.current) {
        log("App en primer plano y sin listener: re-chequeando permiso de notificaciones")
        void setup()
      }
    })

    return () => {
      cancelled = true
      listenerRef.current?.remove()
      listenerRef.current = null
      startedRef.current = false
      appStateSub.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return { listenerEnabled }
}
