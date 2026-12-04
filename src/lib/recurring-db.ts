"use client"

import { supabase } from "@/lib/supabase"
import { sanitizeInput } from "@/lib/sanitize"
import { todayString } from "@/lib/utils"
import {
  recurringCommitmentSchema,
  type RecurringCommitmentInput,
} from "@/lib/validation"
import { addMonthsToDateString, recurrenceMonths } from "@/lib/recurring"
import type {
  RecurringCommitment,
  RecurringCommitmentStatus,
} from "@/types"

function buildPayload(input: RecurringCommitmentInput, cycleStartDate: string) {
  return recurringCommitmentSchema.parse(
    sanitizeInput({
      name: input.name,
      description: input.description ?? "",
      category: input.category,
      target_amount: input.target_amount,
      saved_amount: input.saved_amount ?? 0,
      next_due_date: input.next_due_date,
      frequency: input.frequency,
      custom_months: input.frequency === "custom" ? input.custom_months ?? null : null,
      cycle_start_date: cycleStartDate,
      status: input.status ?? "active",
      last_paid_date: input.last_paid_date ?? null,
    })
  )
}

export async function getRecurringCommitments() {
  const { data, error } = await supabase
    .from("recurring_commitments")
    .select("*")
    .order("next_due_date", { ascending: true })

  if (error) throw error
  return data as RecurringCommitment[]
}

export async function createRecurringCommitment(input: RecurringCommitmentInput) {
  const payload = buildPayload(input, input.cycle_start_date ?? todayString())
  const { data, error } = await supabase
    .from("recurring_commitments")
    .insert(payload)
    .select()
    .single()

  if (error) throw error
  return data as RecurringCommitment
}

export async function updateRecurringCommitment(
  id: string,
  input: RecurringCommitmentInput
) {
  let cycleStartDate = input.cycle_start_date
  if (!cycleStartDate) {
    const { data: existing } = await supabase
      .from("recurring_commitments")
      .select("cycle_start_date")
      .eq("id", id)
      .single()
    cycleStartDate = existing?.cycle_start_date ?? todayString()
  }
  const cycleStart = cycleStartDate ?? todayString()

  const payload = buildPayload(input, cycleStart)
  const { data, error } = await supabase
    .from("recurring_commitments")
    .update(payload)
    .eq("id", id)
    .select()
    .single()

  if (error) throw error
  return data as RecurringCommitment
}

export async function deleteRecurringCommitment(id: string) {
  const { error } = await supabase
    .from("recurring_commitments")
    .delete()
    .eq("id", id)

  if (error) throw error
}

export async function setRecurringCommitmentStatus(
  id: string,
  status: RecurringCommitmentStatus
) {
  const { data, error } = await supabase
    .from("recurring_commitments")
    .update({ status })
    .eq("id", id)
    .select()
    .single()

  if (error) throw error
  return data as RecurringCommitment
}

export async function markRecurringCommitmentPaid(
  id: string,
  options: { paidDate: string; renew: boolean }
) {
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
  return data as RecurringCommitment
}
