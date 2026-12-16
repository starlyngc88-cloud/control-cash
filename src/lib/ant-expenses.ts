export type AntExpenseCurrency = "COP" | "EUR"

export type AntExpenseRecord = {
  amount: number
  description?: string | null
  date?: string | null
  categoryName?: string | null
  savingId?: string | null
}

export type AntExpenseGroup = {
  label: string
  count: number
  total: number
  average: number
}

export type AntExpensesResult = {
  threshold: number
  total: number
  count: number
  average: number
  sharePercent: number
  previousTotal: number | null
  changePercent: number | null
  groups: AntExpenseGroup[]
  topLabel: string | null
  topCount: number
  topTotal: number
}

const THRESHOLD_CONFIG: Record<AntExpenseCurrency, { min: number; max: number; fallback: number }> = {
  COP: { min: 10000, max: 30000, fallback: 20000 },
  EUR: { min: 10, max: 40, fallback: 25 },
}

function roundAmount(value: number): number {
  return Math.round(value * 100) / 100
}

export function resolveAntExpenseThreshold(
  budgetTotal: number,
  currency: AntExpenseCurrency = "COP"
): number {
  const config = THRESHOLD_CONFIG[currency]
  if (!Number.isFinite(budgetTotal) || budgetTotal <= 0) return config.fallback
  const raw = budgetTotal * 0.01
  return roundAmount(Math.min(Math.max(raw, config.min), config.max))
}

function conceptLabel(record: AntExpenseRecord): string {
  const description = (record.description ?? "").trim().replace(/\s+/g, " ")
  if (description) return description
  const category = (record.categoryName ?? "").trim().replace(/\s+/g, " ")
  if (category) return category
  return "Sin concepto"
}

function conceptKey(label: string): string {
  return label.toLocaleLowerCase("es-CO")
}

function isSmallExpense(record: AntExpenseRecord, threshold: number): boolean {
  const amount = Number(record.amount)
  return !record.savingId && Number.isFinite(amount) && amount > 0 && amount <= threshold
}

function smallTotal(records: AntExpenseRecord[], threshold: number): { total: number; count: number } {
  let total = 0
  let count = 0
  for (const record of records) {
    if (!isSmallExpense(record, threshold)) continue
    total += Number(record.amount)
    count += 1
  }
  return { total: roundAmount(total), count }
}

export function detectAntExpenses(
  current: AntExpenseRecord[],
  previous: AntExpenseRecord[],
  options: { budgetTotal: number; currency?: string | null }
): AntExpensesResult | null {
  const currency: AntExpenseCurrency = options.currency === "EUR" ? "EUR" : "COP"
  const threshold = resolveAntExpenseThreshold(options.budgetTotal, currency)

  const currentSmall = current.filter((record) => isSmallExpense(record, threshold))
  if (currentSmall.length < 3) return null

  const allCurrentTotal = current.reduce((sum, record) => {
    const amount = Number(record.amount)
    return Number.isFinite(amount) && amount > 0 ? sum + amount : sum
  }, 0)

  const grouped = new Map<string, { label: string; count: number; total: number }>()
  let total = 0
  for (const record of currentSmall) {
    const amount = Number(record.amount)
    total += amount
    const label = conceptLabel(record)
    const key = conceptKey(label)
    const existing = grouped.get(key)
    if (existing) {
      existing.count += 1
      existing.total += amount
    } else {
      grouped.set(key, { label, count: 1, total: amount })
    }
  }

  const groups: AntExpenseGroup[] = [...grouped.values()]
    .map((group) => ({
      label: group.label,
      count: group.count,
      total: roundAmount(group.total),
      average: roundAmount(group.total / group.count),
    }))
    .sort((a, b) => b.total - a.total || b.count - a.count || a.label.localeCompare(b.label))

  const previousSmall = smallTotal(previous, threshold)
  const previousTotal = previousSmall.count > 0 ? previousSmall.total : null
  const changePercent =
    previousTotal !== null && previousTotal > 0
      ? Math.round(((total - previousTotal) / previousTotal) * 100)
      : null

  const roundedTotal = roundAmount(total)
  const top = groups[0]

  return {
    threshold,
    total: roundedTotal,
    count: currentSmall.length,
    average: roundAmount(total / currentSmall.length),
    sharePercent: allCurrentTotal > 0 ? Math.round((total / allCurrentTotal) * 100) : 0,
    previousTotal,
    changePercent,
    groups,
    topLabel: top?.label ?? null,
    topCount: top?.count ?? 0,
    topTotal: top?.total ?? 0,
  }
}
