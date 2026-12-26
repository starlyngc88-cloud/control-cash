import { supabase } from "@/lib/supabase"
import { invalidateCache } from "@/lib/queryCache"
import { todayString } from "@/utils/format"
import { addMonthsToDateString, recurrenceMonths } from "@/lib/recurring"
import type {
  RecurringCommitment,
  RecurringCommitmentCategoryItem,
  RecurringCommitmentInput,
  RecurringCommitmentStatus,
} from "@/types/database"

function buildPayload(input: RecurringCommitmentInput, cycleStartDate: string) {
  return {
    name: input.name.trim(),
    description: input.description?.trim() ?? "",
    category: input.category,
    target_amount: input.target_amount,
    saved_amount: input.saved_amount ?? 0,
    next_due_date: input.next_due_date,
    frequency: input.frequency,
    custom_months: input.frequency === "custom" ? input.custom_months ?? null : null,
    contribution_frequency: input.contribution_frequency ?? "monthly",
    cycle_start_date: cycleStartDate,
    status: input.status ?? "active",
    last_paid_date: input.last_paid_date ?? null,
  }
}

export async function getRecurringCommitments(): Promise<RecurringCommitment[]> {
  const { data, error } = await supabase
    .from("recurring_commitments")
    .select("*")
    .order("next_due_date", { ascending: true })

  if (error) throw error
  return (data ?? []) as RecurringCommitment[]
}

export async function createRecurringCommitment(
  input: RecurringCommitmentInput
): Promise<RecurringCommitment> {
  const payload = buildPayload(input, input.cycle_start_date ?? todayString())
  const { data, error } = await supabase
    .from("recurring_commitments")
    .insert(payload)
    .select()
    .single()

  if (error) throw error
  await invalidateCache(["recurring"])
  return data as RecurringCommitment
}

export async function updateRecurringCommitment(
  id: string,
  input: RecurringCommitmentInput
): Promise<RecurringCommitment> {
  let cycleStartDate = input.cycle_start_date
  if (!cycleStartDate) {
    const { data: existing } = await supabase
      .from("recurring_commitments")
      .select("cycle_start_date")
      .eq("id", id)
      .single()
    cycleStartDate = existing?.cycle_start_date ?? todayString()
  }

  const payload = buildPayload(input, cycleStartDate ?? todayString())
  const { data, error } = await supabase
    .from("recurring_commitments")
    .update(payload)
    .eq("id", id)
    .select()
    .single()

  if (error) throw error
  await invalidateCache(["recurring"])
  return data as RecurringCommitment
}

export async function deleteRecurringCommitment(id: string): Promise<void> {
  const { error } = await supabase.from("recurring_commitments").delete().eq("id", id)
  if (error) throw error
  await invalidateCache(["recurring"])
}

export async function setRecurringCommitmentStatus(
  id: string,
  status: RecurringCommitmentStatus
): Promise<RecurringCommitment> {
  const { data, error } = await supabase
    .from("recurring_commitments")
    .update({ status })
    .eq("id", id)
    .select()
    .single()

  if (error) throw error
  await invalidateCache(["recurring"])
  return data as RecurringCommitment
}

export async function markRecurringCommitmentPaid(
  id: string,
  options: { paidDate: string; renew: boolean }
): Promise<RecurringCommitment> {
  const { data: current, error: getError } = await supabase
    .from("recurring_commitments")
    .select("*")
    .eq("id", id)
    .single()

  if (getError) throw getError
  const commitment = current as RecurringCommitment

  if (!options.renew) {
    const { data, error } = await supabase
      .from("recurring_commitments")
      .update({
        status: "paid",
        saved_amount: commitment.target_amount,
        last_paid_date: options.paidDate,
      })
      .eq("id", id)
      .select()
      .single()

    if (error) throw error
    await invalidateCache(["recurring"])
    return data as RecurringCommitment
  }

  const months = recurrenceMonths(commitment.frequency, commitment.custom_months)
  const nextDueDate = addMonthsToDateString(commitment.next_due_date, months)
  const { data, error } = await supabase
    .from("recurring_commitments")
    .update({
      status: "active",
      saved_amount: 0,
      next_due_date: nextDueDate,
      cycle_start_date: options.paidDate,
      last_paid_date: options.paidDate,
    })
    .eq("id", id)
    .select()
    .single()

  if (error) throw error
  await invalidateCache(["recurring"])
  return data as RecurringCommitment
}

export async function getRecurringCommitmentCategories(): Promise<RecurringCommitmentCategoryItem[]> {
  const { data, error } = await supabase
    .from("recurring_commitment_categories")
    .select("*")
    .order("name")

  if (error) throw error
  return (data ?? []) as RecurringCommitmentCategoryItem[]
}

export async function createRecurringCommitmentCategory(input: {
  name: string
}): Promise<RecurringCommitmentCategoryItem> {
  const { data, error } = await supabase
    .from("recurring_commitment_categories")
    .insert({ name: input.name.trim() })
    .select()
    .single()

  if (error) throw error
  await invalidateCache(["recurring"])
  return data as RecurringCommitmentCategoryItem
}
