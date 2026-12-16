export type KpiDelta = {
  value: number
  previous: number | null
  changePercent: number | null
}

export type AnalysisKpis = {
  ingresos: KpiDelta
  gastos: KpiDelta
  ahorro: KpiDelta
  tasaAhorro: KpiDelta
}

export type BudgetRealStatus = "ok" | "warning" | "over"

export type BudgetRealItem = {
  id: string
  name: string
  budgeted: number
  spent: number
  percent: number
  remaining: number
  status: BudgetRealStatus
}

export type DailySpendPoint = {
  date: string
  day: number
  label: string
  total: number
}

export type MonthProjection = {
  month: string
  daysElapsed: number
  daysInMonth: number
  spent: number
  dailyAverage: number
  projected: number
  budgeted: number
  difference: number | null
  differencePercent: number | null
  safeDailySpend: number | null
}

export type AnalysisDashboard = {
  kpis: AnalysisKpis
  budgetVsReal: BudgetRealItem[]
  budgetMonth: string
  dailySpend: DailySpendPoint[]
  dailyAverage: number
  maxDay: DailySpendPoint | null
  weekendAverage: number
  weekdayAverage: number
  projection: MonthProjection | null
}

export type AnalysisExpenseRow = {
  amount: number
  date?: string | null
  saving_id?: string | null
  budget_category_id?: string | null
}

export type BudgetCategoryLike = {
  id: string
  name: string
  budgeted: number
  parent_id?: string | null
}

function round(value: number, decimals: number = 2): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

export function parseYmd(date: string): Date {
  return new Date(date + "T00:00:00")
}

export function formatYmd(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export function addDays(date: string, delta: number): string {
  const d = parseYmd(date)
  d.setDate(d.getDate() + delta)
  return formatYmd(d)
}

export function previousRange(startDate: string, endDate: string): { startDate: string; endDate: string } | null {
  if (!startDate || !endDate) return null
  const start = parseYmd(startDate)
  const end = parseYmd(endDate)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) return null
  const days = Math.round((end.getTime() - start.getTime()) / 86400000) + 1
  const prevEnd = addDays(startDate, -1)
  const prevStart = addDays(prevEnd, -(days - 1))
  return { startDate: prevStart, endDate: prevEnd }
}

export function monthRange(monthStr: string): { startDate: string; endDate: string; daysInMonth: number } {
  const [year, month] = monthStr.split("-").map(Number)
  const daysInMonth = new Date(year, month, 0).getDate()
  return {
    startDate: `${monthStr}-01`,
    endDate: `${monthStr}-${String(daysInMonth).padStart(2, "0")}`,
    daysInMonth,
  }
}

function percentChange(current: number, previous: number): number | null {
  if (!Number.isFinite(previous) || previous === 0) return current === 0 ? 0 : null
  return Math.round(((current - previous) / Math.abs(previous)) * 100)
}

function kpiDelta(current: number, previous: number, hasPrevious: boolean): KpiDelta {
  return {
    value: round(current),
    previous: hasPrevious ? round(previous) : null,
    changePercent: hasPrevious ? percentChange(current, previous) : null,
  }
}

export function computeKpis(
  currentIncome: number,
  currentExpense: number,
  previousIncome: number | null,
  previousExpense: number | null
): AnalysisKpis {
  const hasPrevious = previousIncome !== null && previousExpense !== null
  const prevIncome = previousIncome ?? 0
  const prevExpense = previousExpense ?? 0
  const currentSavings = currentIncome - currentExpense
  const previousSavings = prevIncome - prevExpense
  const currentRate = currentIncome > 0 ? (currentSavings / currentIncome) * 100 : 0
  const previousRate = prevIncome > 0 ? (previousSavings / prevIncome) * 100 : 0

  return {
    ingresos: kpiDelta(currentIncome, prevIncome, hasPrevious),
    gastos: kpiDelta(currentExpense, prevExpense, hasPrevious),
    ahorro: kpiDelta(currentSavings, previousSavings, hasPrevious),
    tasaAhorro: kpiDelta(currentRate, previousRate, hasPrevious),
  }
}

export function buildDailySpend(
  startDate: string,
  endDate: string,
  rows: AnalysisExpenseRow[]
): {
  points: DailySpendPoint[]
  dailyAverage: number
  maxDay: DailySpendPoint | null
  weekendAverage: number
  weekdayAverage: number
} {
  const totals = new Map<string, number>()
  for (const row of rows) {
    if (row.saving_id || !row.date) continue
    const amount = Number(row.amount)
    if (!Number.isFinite(amount) || amount <= 0) continue
    totals.set(row.date, (totals.get(row.date) ?? 0) + amount)
  }

  const points: DailySpendPoint[] = []
  const start = parseYmd(startDate)
  const end = parseYmd(endDate)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    return { points, dailyAverage: 0, maxDay: null, weekendAverage: 0, weekdayAverage: 0 }
  }

  const cursor = new Date(start)
  while (cursor <= end) {
    const date = formatYmd(cursor)
    const total = round(totals.get(date) ?? 0)
    points.push({
      date,
      day: cursor.getDate(),
      label: String(cursor.getDate()),
      total,
    })
    cursor.setDate(cursor.getDate() + 1)
  }

  const grandTotal = points.reduce((sum, point) => sum + point.total, 0)
  const days = points.length || 1
  const maxDay = points.reduce<DailySpendPoint | null>(
    (best, point) => (!best || point.total > best.total ? point : best),
    null
  )
  const maxWithSpend = maxDay && maxDay.total > 0 ? maxDay : null

  let weekendTotal = 0
  let weekendDays = 0
  let weekdayTotal = 0
  let weekdayDays = 0
  for (const point of points) {
    const dow = parseYmd(point.date).getDay()
    if (dow === 0 || dow === 6) {
      weekendTotal += point.total
      weekendDays += 1
    } else {
      weekdayTotal += point.total
      weekdayDays += 1
    }
  }

  return {
    points,
    dailyAverage: round(grandTotal / days),
    maxDay: maxWithSpend,
    weekendAverage: weekendDays > 0 ? round(weekendTotal / weekendDays) : 0,
    weekdayAverage: weekdayDays > 0 ? round(weekdayTotal / weekdayDays) : 0,
  }
}

export function buildBudgetVsReal(
  categories: BudgetCategoryLike[],
  rows: AnalysisExpenseRow[]
): BudgetRealItem[] {
  const parentIds = new Set(categories.filter((cat) => cat.parent_id).map((cat) => cat.parent_id as string))
  const leaves = categories.filter((cat) => !parentIds.has(cat.id))
  const spent = new Map<string, number>()
  for (const row of rows) {
    if (row.saving_id || !row.budget_category_id) continue
    const amount = Number(row.amount)
    if (!Number.isFinite(amount) || amount <= 0) continue
    spent.set(row.budget_category_id, (spent.get(row.budget_category_id) ?? 0) + amount)
  }

  const items: BudgetRealItem[] = []
  for (const cat of leaves) {
    const budgeted = Number(cat.budgeted)
    if (!Number.isFinite(budgeted) || budgeted <= 0) continue
    const spentAmount = spent.get(cat.id) ?? 0
    const percent = round((spentAmount / budgeted) * 100, 1)
    const remaining = round(budgeted - spentAmount)
    items.push({
      id: cat.id,
      name: cat.name,
      budgeted: round(budgeted),
      spent: round(spentAmount),
      percent,
      remaining,
      status: percent > 100 ? "over" : percent >= 80 ? "warning" : "ok",
    })
  }

  return items.sort((a, b) => b.percent - a.percent || b.spent - a.spent)
}

export function buildProjection(
  today: string,
  spent: number,
  budgeted: number
): MonthProjection {
  const monthStr = today.slice(0, 7)
  const { daysInMonth } = monthRange(monthStr)
  const day = parseYmd(today).getDate()
  const daysElapsed = Math.max(1, day)
  const dailyAverage = spent / daysElapsed
  const projected = dailyAverage * daysInMonth
  const hasBudget = Number.isFinite(budgeted) && budgeted > 0
  const remainingDays = Math.max(0, daysInMonth - day)
  const safeDailySpend =
    hasBudget && remainingDays > 0 ? round(Math.max(0, budgeted - spent) / remainingDays) : null

  return {
    month: monthStr,
    daysElapsed,
    daysInMonth,
    spent: round(spent),
    dailyAverage: round(dailyAverage),
    projected: round(projected),
    budgeted: round(hasBudget ? budgeted : 0),
    difference: hasBudget ? round(projected - budgeted) : null,
    differencePercent: hasBudget ? Math.round(((projected - budgeted) / budgeted) * 100) : null,
    safeDailySpend,
  }
}
