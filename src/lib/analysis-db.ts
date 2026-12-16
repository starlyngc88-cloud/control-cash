import { supabase } from "./supabase"
import { getMonthCategories } from "./db"
import {
  buildBudgetVsReal,
  buildDailySpend,
  buildProjection,
  computeKpis,
  formatYmd,
  monthRange,
  previousRange,
  type AnalysisDashboard,
  type AnalysisExpenseRow,
  type BudgetCategoryLike,
} from "./analysis"

function sumBudgetLeaves(categories: BudgetCategoryLike[]): number {
  const parentIds = new Set(categories.filter((cat) => cat.parent_id).map((cat) => cat.parent_id as string))
  return categories
    .filter((cat) => !parentIds.has(cat.id))
    .reduce((sum, cat) => sum + Number(cat.budgeted || 0), 0)
}

export async function getAnalysisDashboard(startDate: string, endDate: string): Promise<AnalysisDashboard> {
  const prev = previousRange(startDate, endDate)
  const today = formatYmd(new Date())
  const currentMonth = today.slice(0, 7)
  const currentMonthRange = monthRange(currentMonth)
  const budgetMonth = endDate.length >= 7 ? endDate.slice(0, 7) : currentMonth
  const budgetRange = monthRange(budgetMonth)

  const [curIncomeRes, curExpenseRes, prevIncomeRes, prevExpenseRes, budgetMbRes, projMbRes, projExpenseRes] =
    await Promise.all([
      supabase.from("income").select("amount").gte("date", startDate).lte("date", endDate),
      supabase
        .from("expenses")
        .select("amount, date, saving_id, budget_category_id")
        .gte("date", startDate)
        .lte("date", endDate),
      prev
        ? supabase.from("income").select("amount").gte("date", prev.startDate).lte("date", prev.endDate)
        : Promise.resolve({ data: [] }),
      prev
        ? supabase.from("expenses").select("amount").gte("date", prev.startDate).lte("date", prev.endDate)
        : Promise.resolve({ data: [] }),
      supabase.from("monthly_budgets").select("id, template_id").eq("month", budgetRange.startDate).maybeSingle(),
      supabase.from("monthly_budgets").select("id, template_id").eq("month", currentMonthRange.startDate).maybeSingle(),
      supabase
        .from("expenses")
        .select("amount, saving_id")
        .gte("date", currentMonthRange.startDate)
        .lte("date", today),
    ])

  const currentIncome = ((curIncomeRes.data ?? []) as { amount: number }[]).reduce(
    (sum, row) => sum + Number(row.amount || 0),
    0
  )
  const currentExpenseRows = (curExpenseRes.data ?? []) as AnalysisExpenseRow[]
  const currentExpense = currentExpenseRows
    .filter((row) => !row.saving_id)
    .reduce((sum, row) => sum + Number(row.amount || 0), 0)

  const previousIncome = prev
    ? ((prevIncomeRes.data ?? []) as { amount: number }[]).reduce((sum, row) => sum + Number(row.amount || 0), 0)
    : null
  const previousExpense = prev
    ? ((prevExpenseRes.data ?? []) as { amount: number }[])
        .filter((row) => !((row as { saving_id?: string | null }).saving_id))
        .reduce((sum, row) => sum + Number((row as { amount?: number }).amount || 0), 0)
    : null

  const kpis = computeKpis(currentIncome, currentExpense, previousIncome, previousExpense)

  const daily = buildDailySpend(startDate, endDate, currentExpenseRows)

  let budgetVsReal: AnalysisDashboard["budgetVsReal"] = []
  const budgetMb = budgetMbRes.data as { id: string; template_id: string } | null
  if (budgetMb) {
    const [cats, budgetExpensesRes] = await Promise.all([
      getMonthCategories(budgetMb.id, budgetMb.template_id),
      supabase
        .from("expenses")
        .select("amount, saving_id, budget_category_id")
        .gte("date", budgetRange.startDate)
        .lte("date", budgetRange.endDate),
    ])
    budgetVsReal = buildBudgetVsReal(
      cats as BudgetCategoryLike[],
      (budgetExpensesRes.data ?? []) as AnalysisExpenseRow[]
    )
  }

  const projectionSpent = ((projExpenseRes.data ?? []) as { amount: number; saving_id?: string | null }[])
    .filter((row) => !row.saving_id)
    .reduce((sum, row) => sum + Number(row.amount || 0), 0)
  let projectionBudgeted = 0
  const projMb = projMbRes.data as { id: string; template_id: string } | null
  if (projMb) {
    const cats = await getMonthCategories(projMb.id, projMb.template_id)
    projectionBudgeted = sumBudgetLeaves(cats as BudgetCategoryLike[])
  }
  const projection = buildProjection(today, projectionSpent, projectionBudgeted)

  return {
    kpis,
    budgetVsReal,
    budgetMonth,
    dailySpend: daily.points,
    dailyAverage: daily.dailyAverage,
    maxDay: daily.maxDay,
    weekendAverage: daily.weekendAverage,
    weekdayAverage: daily.weekdayAverage,
    projection,
  }
}
