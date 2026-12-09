import { toLocalDateString, todayString } from "@/utils/format"
import type {
  RecurringCommitment,
  RecurringCommitmentFrequency,
  RecurringContributionFrequency,
} from "@/types/database"

const MS_PER_DAY = 86_400_000

export const RECURRING_FREQUENCIES: { value: RecurringCommitmentFrequency; label: string }[] = [
  { value: "monthly", label: "Mensual" },
  { value: "quarterly", label: "Trimestral" },
  { value: "semiannual", label: "Semestral" },
  { value: "annual", label: "Anual" },
  { value: "custom", label: "Personalizado" },
]

export const CONTRIBUTION_FREQUENCIES: { value: RecurringContributionFrequency; label: string }[] = [
  { value: "monthly", label: "Mensual" },
  { value: "biweekly", label: "Quincenal" },
  { value: "weekly", label: "Semanal" },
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

function calendarMonthsLeft(dateStr: string, today: string = todayString()): number {
  const due = parseLocalDate(dateStr)
  const now = parseLocalDate(today)
  const diff = (due.getFullYear() - now.getFullYear()) * 12 + (due.getMonth() - now.getMonth())
  return Math.max(1, diff)
}

export function monthsLeft(dateStr: string, today: string = todayString()): number {
  return calendarMonthsLeft(dateStr, today)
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

function contributionPeriodDays(frequency: RecurringContributionFrequency): number {
  switch (frequency) {
    case "weekly":
      return 7
    case "biweekly":
      return 14
    case "monthly":
    default:
      return 30
  }
}

export function contributionPeriodsLeft(
  dateStr: string,
  contributionFrequency: RecurringContributionFrequency = "monthly",
  today: string = todayString()
): number {
  if (contributionFrequency === "monthly") {
    return calendarMonthsLeft(dateStr, today)
  }
  const days = Math.max(1, daysUntil(dateStr, today))
  return Math.max(1, Math.ceil(days / contributionPeriodDays(contributionFrequency)))
}

function periodsPerMonth(frequency: RecurringContributionFrequency): number {
  switch (frequency) {
    case "weekly":
      return 52 / 12
    case "biweekly":
      return 26 / 12
    case "monthly":
    default:
      return 1
  }
}

export function contributionPerPeriod(
  commitment: Pick<
    RecurringCommitment,
    "target_amount" | "saved_amount" | "next_due_date" | "contribution_frequency"
  >,
  today: string = todayString()
): number {
  const remaining = Math.max(0, Number(commitment.target_amount) - Number(commitment.saved_amount))
  if (remaining <= 0) return 0
  const freq = commitment.contribution_frequency ?? "monthly"
  return remaining / contributionPeriodsLeft(commitment.next_due_date, freq, today)
}

export function monthlyProvision(
  commitment: Pick<
    RecurringCommitment,
    "target_amount" | "saved_amount" | "next_due_date" | "contribution_frequency"
  >,
  today: string = todayString()
): number {
  const remaining = Math.max(0, Number(commitment.target_amount) - Number(commitment.saved_amount))
  if (remaining <= 0) return 0
  const freq = commitment.contribution_frequency ?? "monthly"
  const perPeriod = contributionPerPeriod(commitment, today)
  return Math.min(remaining, perPeriod * periodsPerMonth(freq))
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

export function semaforoColors(color: RecurringSemaforo) {
  switch (color) {
    case "red":
      return { dot: "#ef4444", text: "#dc2626", bg: "#fef2f2", border: "#fecaca" }
    case "yellow":
      return { dot: "#eab308", text: "#ca8a04", bg: "#fefce8", border: "#fde68a" }
    case "green":
      return { dot: "#22c55e", text: "#16a34a", bg: "#f0fdf4", border: "#bbf7d0" }
    default:
      return { dot: "#94a3b8", text: "#64748b", bg: "#f8fafc", border: "#e2e8f0" }
  }
}

export function formatRecurringDate(dateStr: string): string {
  return parseLocalDate(dateStr).toLocaleDateString("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}
