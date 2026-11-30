import { useEffect, useRef, useState } from "react"
import { AppState, type AppStateStatus } from "react-native"
import NetInfo from "@react-native-community/netinfo"
import { handleWalletNotification } from "@/services/walletService"
import {
  getCaptures,
  updateCapture,
  upsertCapture,
  type WalletCapture,
} from "@/services/walletCaptures"
import { useAuth } from "@/providers/AuthProvider"
import { useLanguage } from "@/i18n"

const DEBUG = typeof __DEV__ !== "undefined" ? __DEV__ : true
const MAX_RETRIES = 5

type WalletEvent = {
  id?: string
  title: string
  text: string
  packageName: string
  timestamp?: number
}

type NativeModule = typeof import("@/modules/notifications")

function log(msg: string, data?: unknown) {
  if (DEBUG) console.log(`[KellyCash][Wallet] ${msg}`, data ?? "")
}

export function useWalletNotifications() {
  const { person } = useAuth()
  const { currency } = useLanguage()
  const [listenerEnabled, setListenerEnabled] = useState<boolean | null>(null)

  const personIdRef = useRef(person?.id)
  const currencyRef = useRef(currency)
  const moduleRef = useRef<NativeModule | null>(null)
  const listenerRef = useRef<{ remove: () => void } | null>(null)
  const startedRef = useRef(false)
  const processingRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    personIdRef.current = person?.id
  }, [person?.id])

  useEffect(() => {
    currencyRef.current = currency
  }, [currency])

  async function loadModule(): Promise<NativeModule | null> {
    if (moduleRef.current) return moduleRef.current
    try {
      const mod = await import("@/modules/notifications")
      moduleRef.current = mod
      return mod
    } catch (error) {
      log("Módulo de notificaciones no disponible", error)
      moduleRef.current = null
      return null
    }
  }

  function captureIdFor(event: WalletEvent): string {
    return (
      event.id ||
      `${event.packageName}|${event.timestamp ?? Date.now()}|${event.title}|${event.text}`
    )
  }

  async function processEvent(event: WalletEvent): Promise<void> {
    const id = captureIdFor(event)
    if (processingRef.current.has(id)) return
    processingRef.current.add(id)

    try {
      if (event.packageName.toLowerCase().includes("nequi") && currencyRef.current !== "COP") {
        const ignored: WalletCapture = {
          id,
          title: event.title,
          text: event.text,
          packageName: event.packageName,
          receivedAt: event.timestamp ?? Date.now(),
          parsed: null,
          status: "ignored",
          reason: "Nequi requiere moneda COP",
          retries: 0,
        }
        await upsertCapture(ignored)
        return
      }

      const queued: WalletCapture = {
        id,
        title: event.title,
        text: event.text,
        packageName: event.packageName,
        receivedAt: event.timestamp ?? Date.now(),
        parsed: null,
        status: "queued",
        retries: 0,
      }
      await upsertCapture(queued)

      const result = await handleWalletNotification(
        event.title,
        event.text,
        personIdRef.current,
        currencyRef.current
      )

      if (!result) {
        await updateCapture(id, {
          status: "error",
          reason: "No se pudo interpretar el monto",
          parsed: null,
        })
        return
      }

      await updateCapture(id, {
        status: result.status,
        parsed: result,
        reason: result.error,
        expenseId: result.expenseId,
        incomeId: result.incomeId,
      })
      log("Captura procesada", { id, status: result.status, kind: result.kind })
    } catch (error) {
      await updateCapture(id, {
        status: "error",
        reason: error instanceof Error ? error.message : "Error inesperado",
      }).catch(() => {})
      log("Error procesando captura", error)
    } finally {
      processingRef.current.delete(id)
      moduleRef.current?.ackNotification(id)
    }
  }

  async function processNativePending(): Promise<void> {
    const mod = await loadModule()
    if (!mod) return
    const pending = mod.getPendingNotifications()
    if (pending.length === 0) return
    log(`Procesando ${pending.length} captura(s) pendiente(s) del sistema`)

    const existing = new Map((await getCaptures()).map((capture) => [capture.id, capture]))
    for (const item of pending) {
      const previous = existing.get(item.id)
      if (previous && previous.status !== "queued" && previous.status !== "pending") {
        mod.ackNotification(item.id)
        continue
      }
      await processEvent({
        id: item.id,
        title: item.title,
        text: item.text,
        packageName: item.packageName,
        timestamp: item.timestamp,
      })
    }
  }

  async function retryPendingCaptures(): Promise<void> {
    const captures = await getCaptures()
    const retryable = captures.filter(
      (capture) =>
        (capture.status === "queued" || capture.status === "pending") &&
        capture.retries < MAX_RETRIES
    )
    if (retryable.length === 0) return

    log(`Reintentando ${retryable.length} captura(s)`)
    for (const capture of retryable) {
      if (processingRef.current.has(capture.id)) continue
      processingRef.current.add(capture.id)
      try {
        const result = await handleWalletNotification(
          capture.title,
          capture.text,
          personIdRef.current,
          currencyRef.current
        )
        if (!result) {
          await updateCapture(capture.id, {
            status: "error",
            reason: "No se pudo interpretar el monto",
            retries: capture.retries + 1,
          })
        } else {
          await updateCapture(capture.id, {
            status: result.status,
            parsed: result,
            reason: result.error,
            expenseId: result.expenseId,
            incomeId: result.incomeId,
            retries: capture.retries + 1,
          })
        }
      } catch (error) {
        await updateCapture(capture.id, {
          status: "error",
          reason: error instanceof Error ? error.message : "Error inesperado",
          retries: capture.retries + 1,
        }).catch(() => {})
      } finally {
        processingRef.current.delete(capture.id)
      }
    }
  }

  useEffect(() => {
    let cancelled = false

    async function setup() {
      const mod = await loadModule()
      if (cancelled) return
      if (!mod) {
        setListenerEnabled(null)
        return
      }

      const enabled = mod.isListenerEnabled()
      setListenerEnabled(enabled)
      if (!enabled) {
        log("Acceso a notificaciones desactivado")
        return
      }

      if (!startedRef.current) {
        await mod.startListening()
        if (cancelled) return
        listenerRef.current?.remove()
        listenerRef.current = mod.addNotificationListener((event) => {
          void processEvent(event as WalletEvent)
        })
        startedRef.current = true
      }

      await processNativePending()
    }

    void setup()

    const appStateSub = AppState.addEventListener("change", (state: AppStateStatus) => {
      if (state === "active") {
        void (async () => {
          await setup()
          await retryPendingCaptures()
        })()
      }
    })

    const unsubscribeNetInfo = NetInfo.addEventListener((state) => {
      if (state.isConnected) {
        void retryPendingCaptures()
      }
    })

    return () => {
      cancelled = true
      listenerRef.current?.remove()
      listenerRef.current = null
      startedRef.current = false
      appStateSub.remove()
      unsubscribeNetInfo()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!person?.id) return
    void processNativePending()
    void retryPendingCaptures()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [person?.id])

  return { listenerEnabled }
}
