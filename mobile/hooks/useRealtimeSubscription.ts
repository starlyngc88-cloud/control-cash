import { useEffect, useRef } from "react"
import { AppState, AppStateStatus } from "react-native"
import { supabase } from "@/lib/supabase"
import { invalidateCache, type CacheTag } from "@/lib/queryCache"
import type { RealtimeChannel } from "@supabase/supabase-js"

type PostgresChangePayload = {
  eventType: "INSERT" | "UPDATE" | "DELETE"
  new?: Record<string, unknown>
  old?: Record<string, unknown>
}

type Handler = (payload: Record<string, unknown>) => void

const DEBOUNCE_MS = 500

const TABLE_TAGS: Record<string, CacheTag[]> = {
  expenses: ["expenses", "budgets"],
  income: ["incomes", "budgets"],
  savings: ["savings"],
  saving_movements: ["savings"],
  saving_categories: ["savings"],
  budget_templates: ["budgets"],
  budget_categories: ["budgets"],
  monthly_budgets: ["budgets"],
  people: ["people"],
  expense_categories: ["categories", "expenses"],
  income_categories: ["categories", "incomes"],
  commitments: ["commitments"],
  commitment_payments: ["commitments"],
  recurring_commitments: ["recurring"],
  recurring_commitment_categories: ["recurring"],
  future_expenses: ["future"],
  future_expense_categories: ["future"],
  tasks: ["tasks"],
  task_categories: ["tasks"],
}

export function useRealtimeSubscription(
  table: string,
  onInsert?: Handler,
  onUpdate?: Handler,
  onDelete?: Handler
) {
  const channelRef = useRef<RealtimeChannel | null>(null)
  const callbacksRef = useRef({ onInsert, onUpdate, onDelete })
  const timersRef = useRef<Record<PostgresChangePayload["eventType"], ReturnType<typeof setTimeout> | null>>({
    INSERT: null,
    UPDATE: null,
    DELETE: null,
  })

  useEffect(() => {
    callbacksRef.current = { onInsert, onUpdate, onDelete }
  }, [onInsert, onUpdate, onDelete])

  useEffect(() => {
    const tags = TABLE_TAGS[table] ?? []

    const schedule = (eventType: PostgresChangePayload["eventType"], payload: Record<string, unknown>) => {
      const existing = timersRef.current[eventType]
      if (existing) clearTimeout(existing)
      timersRef.current[eventType] = setTimeout(() => {
        timersRef.current[eventType] = null
        void (async () => {
          if (tags.length > 0) await invalidateCache(tags)
          const { onInsert: insert, onUpdate: update, onDelete: del } = callbacksRef.current
          if (eventType === "INSERT") insert?.(payload)
          else if (eventType === "UPDATE") update?.(payload)
          else del?.(payload)
        })()
      }, DEBOUNCE_MS)
    }

    const createChannel = () => {
      const channel = supabase
        .channel(`realtime-${table}-${Date.now()}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table },
          (payload: PostgresChangePayload) => {
            if (payload.eventType === "INSERT" || payload.eventType === "UPDATE" || payload.eventType === "DELETE") {
              schedule(payload.eventType, payload.eventType === "DELETE" ? payload.old ?? {} : payload.new ?? {})
            }
          }
        )
        .subscribe()
      channelRef.current = channel
    }

    createChannel()

    const handleAppState = (state: AppStateStatus) => {
      if (state !== "active" || !channelRef.current) return
      supabase.removeChannel(channelRef.current)
      createChannel()
    }

    const sub = AppState.addEventListener("change", handleAppState)

    return () => {
      sub.remove()
      ;(Object.keys(timersRef.current) as PostgresChangePayload["eventType"][]).forEach((key) => {
        const timer = timersRef.current[key]
        if (timer) clearTimeout(timer)
        timersRef.current[key] = null
      })
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current)
        channelRef.current = null
      }
    }
  }, [table])
}
