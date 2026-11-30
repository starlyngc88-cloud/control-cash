import {
  parseWalletNotification,
  type ParsedPayment,
  type PaymentCurrency,
} from "./walletParser"
import {
  createExpense,
  createIncome,
  findOrCreateWalletCategory,
  findOrCreateWalletIncomeCategory,
} from "./api"
import { getWalletIncomeCategoryId, getWalletPersonId } from "./walletSettings"
import { supabase } from "@/lib/supabase"
import type { Expense, Income } from "@/types/database"

export type WalletOutcomeStatus = "processed" | "review" | "pending" | "error"

export type WalletPayment = ParsedPayment & {
  status: WalletOutcomeStatus
  error?: string
  expenseId?: string
  incomeId?: string
}

// Ventana para considerar que dos movimientos idénticos son el mismo pago.
const DUPLICATE_WINDOW_MS = 2 * 60 * 1000

async function resolvePersonId(explicit?: string): Promise<string | null> {
  const stored = await getWalletPersonId()
  if (stored) return stored
  if (explicit) return explicit

  const {
    data: { session },
  } = await supabase.auth.getSession()
  const userId = session?.user?.id
  if (!userId) return null

  const { data: person, error } = await supabase
    .from("people")
    .select("id")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle()
  if (error) return null
  return person?.id ?? null
}

async function ensureIncomeCategory(): Promise<string | null> {
  const stored = await getWalletIncomeCategoryId()
  if (stored) return stored
  return findOrCreateWalletIncomeCategory()
}

async function findRecentExpenseDuplicate(
  personId: string,
  amount: number,
  description: string,
  date: string,
  categoryId: string
): Promise<string | null> {
  try {
    const since = new Date(Date.now() - DUPLICATE_WINDOW_MS).toISOString()
    const { data, error } = await supabase
      .from("expenses")
      .select("id")
      .eq("person_id", personId)
      .eq("amount", amount)
      .eq("description", description)
      .eq("date", date)
      .eq("expense_category_id", categoryId)
      .gte("created_at", since)
      .limit(1)
    if (error) return null
    return data && data.length > 0 ? (data[0] as { id: string }).id : null
  } catch {
    return null
  }
}

async function findRecentIncomeDuplicate(
  personId: string,
  amount: number,
  description: string,
  date: string,
  categoryId: string | null
): Promise<string | null> {
  try {
    const since = new Date(Date.now() - DUPLICATE_WINDOW_MS).toISOString()
    let query = supabase
      .from("income")
      .select("id")
      .eq("person_id", personId)
      .eq("amount", amount)
      .eq("description", description)
      .eq("date", date)
      .gte("created_at", since)
      .limit(1)
    query = categoryId ? query.eq("category_id", categoryId) : query.is("category_id", null)
    const { data, error } = await query
    if (error) return null
    return data && data.length > 0 ? (data[0] as { id: string }).id : null
  } catch {
    return null
  }
}

function classifyError(error?: string): WalletOutcomeStatus {
  if (!error) return "error"
  const normalized = error.toLowerCase()
  if (normalized.includes("persona")) return "review"
  if (
    normalized.includes("network") ||
    normalized.includes("fetch") ||
    normalized.includes("timeout") ||
    normalized.includes("conexión") ||
    normalized.includes("conexion")
  ) {
    return "pending"
  }
  return "error"
}

export async function registerWalletExpense(input: {
  amount: number
  description: string
  date: string
  personId?: string
}): Promise<{ expenseId?: string; error?: string }> {
  const personId = await resolvePersonId(input.personId)
  if (!personId) return { error: "No se pudo identificar la persona" }

  const categoryId = await findOrCreateWalletCategory()
  if (!categoryId) return { error: "No se pudo crear la categoría WALLET" }

  const duplicateId = await findRecentExpenseDuplicate(
    personId,
    input.amount,
    input.description,
    input.date,
    categoryId
  )
  if (duplicateId) return { expenseId: duplicateId }

  try {
    const expense = (await createExpense({
      person_id: personId,
      amount: input.amount,
      description: input.description,
      date: input.date,
      expense_category_id: categoryId,
    })) as Expense
    return { expenseId: expense.id }
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Error desconocido" }
  }
}

export async function registerWalletIncome(input: {
  amount: number
  description: string
  date: string
  personId?: string
  categoryId?: string | null
}): Promise<{ incomeId?: string; error?: string }> {
  const personId = await resolvePersonId(input.personId)
  if (!personId) return { error: "No se pudo identificar la persona" }

  const categoryId =
    input.categoryId !== undefined ? input.categoryId : await ensureIncomeCategory()

  const duplicateId = await findRecentIncomeDuplicate(
    personId,
    input.amount,
    input.description,
    input.date,
    categoryId ?? null
  )
  if (duplicateId) return { incomeId: duplicateId }

  try {
    const { data, error } = await createIncome({
      person_id: personId,
      amount: input.amount,
      description: input.description,
      date: input.date,
      category_id: categoryId ?? null,
    })
    if (error) return { error: error.message }
    return { incomeId: (data as Income).id }
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Error desconocido" }
  }
}

export async function handleWalletNotification(
  title: string,
  text: string,
  personId?: string,
  currency?: PaymentCurrency
): Promise<WalletPayment | null> {
  const parsed = parseWalletNotification(title, text)
  if (!parsed) return null

  if (parsed.currency && currency && parsed.currency !== currency) {
    return {
      ...parsed,
      status: "review",
      error: `Moneda detectada ${parsed.currency}, configurada ${currency}`,
    }
  }

  if (parsed.kind === "unknown") {
    return {
      ...parsed,
      status: "review",
      error: "No se pudo determinar si es gasto o ingreso",
    }
  }

  if (parsed.confidence < 0.5) {
    return { ...parsed, status: "review", error: "Monto detectado con baja confianza" }
  }

  if (parsed.kind === "income") {
    const result = await registerWalletIncome({
      amount: parsed.amount,
      description: parsed.description,
      date: parsed.date,
      personId,
    })
    if (result.incomeId) {
      return { ...parsed, status: "processed", incomeId: result.incomeId }
    }
    return { ...parsed, status: classifyError(result.error), error: result.error }
  }

  const result = await registerWalletExpense({
    amount: parsed.amount,
    description: parsed.description,
    date: parsed.date,
    personId,
  })
  if (result.expenseId) {
    return { ...parsed, status: "processed", expenseId: result.expenseId }
  }
  return { ...parsed, status: classifyError(result.error), error: result.error }
}
