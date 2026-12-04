import { toLocalDateString, todayString } from "@/lib/utils"
import type {
  RecurringCommitment,
  RecurringCommitmentCategory,
  RecurringCommitmentFrequency,
} from "@/types"

const MS_PER_DAY = 86_400_000

export const RECURRING_CATEGORIES: RecurringCommitmentCategory[] = [
  "seguros",
  "mantenimiento",
  "impuestos",
  "suscripciones",
  "otros",
]

export const RECURRING_FREQUENCIES: RecurringCommitmentFrequency[] = [
  "monthly",
  "quarterly",
  "semiannual",
  "annual",
  "custom",
]

export function parseLocalDate(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00`)
}

export function daysBetween(startDate: string, endDate: string): number {
  return Math.round(
    (parseLocalDate(endDate).getTime() - parseLocalDate(startDate).getTime()) / MS_PER_DAY
  )
}

export function daysUntil(dateStr: string, today: string = todayString()): number {
  return daysBetween(today, dateStr)
}

export function monthsLeft(dateStr: string, today: string = todayString()): number {
  return Math.max(1, Math.ceil(daysUntil(dateStr, today) / 30.44))
}

export function recurrenceMonths(
  frequency: RecurringCommitmentFrequency,
  customMonths?: number | null
): number {
  switch (frequency) {
    case "monthly":
      return 1
    case "quarterly":
      return 3
    case "semiannual":
      return 6
    case "annual":
      return 12
    case "custom":
      return Math.max(1, Math.round(customMonths ?? 1))
    default:
      return 1
  }
}

export function addMonthsToDateString(dateStr: string, months: number): string {
  const date = parseLocalDate(dateStr)
  const day = date.getDate()
  date.setDate(1)
  date.setMonth(date.getMonth() + months)
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  date.setDate(Math.min(day, lastDay))
  return toLocalDateString(date)
}

export function monthlySavingTarget(
  commitment: Pick<RecurringCommitment, "target_amount" | "saved_amount" | "next_due_date">,
  today: string = todayString()
): number {
  const target = Number(commitment.target_amount)
  const saved = Number(commitment.saved_amount)
  const remaining = Math.max(0, target - saved)
  if (remaining <= 0) return 0
  return remaining / monthsLeft(commitment.next_due_date, today)
}

export function cycleProgress(
  commitment: Pick<
    RecurringCommitment,
    "target_amount" | "saved_amount" | "next_due_date" | "cycle_start_date"
  >,
  today: string = todayString()
): { expectedSaved: number; deficitRatio: number; progress: number } {
  const target = Number(commitment.target_amount)
  const saved = Number(commitment.saved_amount)
  const totalDays = Math.max(1, daysBetween(commitment.cycle_start_date, commitment.next_due_date))
  const elapsedDays = Math.min(
    Math.max(daysBetween(commitment.cycle_start_date, today), 0),
    totalDays
  )
  const expectedSaved = target * (elapsedDays / totalDays)
  const deficitRatio = expectedSaved > 0 ? (expectedSaved - saved) / expectedSaved : 0
  const progress = target > 0 ? Math.min(1, saved / target) : 0
  return { expectedSaved, deficitRatio, progress }
}

export type RecurringSemaforo = "red" | "yellow" | "green" | "gray"

export function getRecurringSemaforoColor(
  commitment: Pick<
    RecurringCommitment,
    "status" | "target_amount" | "saved_amount" | "next_due_date" | "cycle_start_date"
  >,
  today: string = todayString()
): RecurringSemaforo {
  if (commitment.status !== "active") return "gray"

  const target = Number(commitment.target_amount)
  const saved = Number(commitment.saved_amount)
  if (saved >= target) return "green"

  const days = daysUntil(commitment.next_due_date, today)
  const { deficitRatio } = cycleProgress(commitment, today)

  if (days <= 30) return "red"
  if (deficitRatio >= 0.25) return "red"
  if (days <= 90) return "yellow"
  if (deficitRatio > 0) return "yellow"
  return "green"
}

export function semaforoClasses(color: RecurringSemaforo) {
  switch (color) {
    case "red":
      return {
        dot: "bg-red-500",
        text: "text-red-600",
        bg: "bg-red-50",
        border: "border-red-200",
      }
    case "yellow":
      return {
        dot: "bg-yellow-500",
        text: "text-yellow-600",
        bg: "bg-yellow-50",
        border: "border-yellow-200",
      }
    case "green":
      return {
        dot: "bg-green-500",
        text: "text-green-600",
        bg: "bg-green-50",
        border: "border-green-200",
      }
    default:
      return {
        dot: "bg-slate-400",
        text: "text-slate-500",
        bg: "bg-slate-50",
        border: "border-slate-200",
      }
  }
}

export function formatRecurringDate(dateStr: string): string {
  return parseLocalDate(dateStr).toLocaleDateString("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}
