import {
  autoGranularity,
  createBudgetTemplate,
  getAllBudgetCategories,
  getAllowedUsers,
  getAnalysisDashboard,
  getBudgetCategoriesForMonth,
  getBudgetTemplates,
  getCashflowData,
  getCategoryCashflowData,
  getCommitmentPayments,
  getCommitments,
  getDashboardData,
  getExpenseCategories,
  getExpenses,
  getFinancialInsights,
  getFutureExpenseCategories,
  getFutureExpenses,
  getIncomeCategories,
  getIncomes,
  getMonthlyBudgetDashboard,
  getMonthlyBudgets,
  getPeople,
  getSavingCategories,
  getSavings,
  getSavingsDashboard,
  getTaskCategories,
  getTasks,
  getUserRole,
  type BudgetCategoryWithTemplate,
  type CommitmentWithRelations,
  type ExpenseWithRelations,
  type FutureExpenseWithRelations,
  type IncomeWithRelations,
  type MonthCategoryNode,
  type MonthlyBudgetWithTotals,
  type SavingWithRelations,
} from "@/services/api"
import { getRecurringCommitments } from "@/services/recurring"
import { getAdminOverview, type AdminOverview } from "@/services/admin"
import type { AnalysisDashboard } from "@/lib/analysis"
import type {
  AllowedUser,
  BudgetTemplate,
  CashflowPoint,
  CategoryCashflowItem,
  CommitmentPayment,
  DashboardData,
  ExpenseCategory,
  FinancialInsight,
  FutureExpense,
  FutureExpenseCategory,
  IncomeCategory,
  Person,
  RecurringCommitment,
  SavingCategory,
  Task,
  TaskCategory,
  UserRole,
} from "@/types/database"

export type DashboardSnapshot = {
  dashboard: DashboardData | null
  cashflowData: CashflowPoint[]
  categoryItems: CategoryCashflowItem[]
  categoryLabels: string[]
  insights: FinancialInsight[]
  analysis: AnalysisDashboard | null
  monthlyBudgetId: string | null
}

export type GastosSnapshot = {
  expenses: ExpenseWithRelations[]
  incomes: IncomeWithRelations[]
  people: Person[]
  categories: ExpenseCategory[]
  budgetCategories: BudgetCategoryWithTemplate[]
  savings: SavingWithRelations[]
}

export type IngresosSnapshot = {
  incomes: IncomeWithRelations[]
  people: Person[]
  categories: IncomeCategory[]
}

export type PresupuestosSnapshot = {
  templates: BudgetTemplate[]
  monthlyBudgets: MonthlyBudgetWithTotals[]
}

export function monthRangeForFilter(months: string[]): { startDate: string; endDate: string } | null {
  const sorted = [...months].sort()
  if (sorted.length === 0) return null
  const startDate = `${sorted[0]}-01`
  const [y, m] = sorted[sorted.length - 1].split("-").map(Number)
  const endDate = `${y}-${String(m).padStart(2, "0")}-${new Date(y, m, 0).getDate().toString().padStart(2, "0")}`
  return { startDate, endDate }
}

export async function loadDashboardData({ months, currency }: { months: string[]; currency: string }): Promise<DashboardSnapshot> {
  let range = { startDate: "", endDate: "" }
  if (months.length > 0) {
    const sorted = [...months].sort()
    const first = sorted[0]
    const [y, m] = sorted[sorted.length - 1].split("-").map(Number)
    range = { startDate: `${first}-01`, endDate: new Date(y, m, 0).toISOString().split("T")[0] }
  }
  const granularity = autoGranularity(range.startDate, range.endDate)
  const [dashboard, budgets, cashflow, category, insights, analysis] = await Promise.all([
    getDashboardData(months),
    getMonthlyBudgets(),
    range.startDate ? getCashflowData(range.startDate, range.endDate, granularity) : Promise.resolve([] as CashflowPoint[]),
    range.startDate
      ? getCategoryCashflowData(range.startDate, range.endDate, granularity)
      : Promise.resolve({ labels: [] as string[], items: [] as CategoryCashflowItem[] }),
    getFinancialInsights(currency),
    range.startDate ? getAnalysisDashboard(range.startDate, range.endDate) : Promise.resolve<AnalysisDashboard | null>(null),
  ])
  let monthlyBudgetId: string | null = null
  if (months.length === 1) {
    const firstDay = `${months[0]}-01`
    monthlyBudgetId = budgets.find((budget) => budget.month === firstDay)?.id ?? null
  }
  return {
    dashboard,
    cashflowData: cashflow,
    categoryItems: category.items,
    categoryLabels: category.labels,
    insights,
    analysis,
    monthlyBudgetId,
  }
}

export async function loadGastosData({ months }: { months: string[] }): Promise<GastosSnapshot> {
  const sorted = [...months].sort()
  const activeMonth = sorted[0] ?? ""
  const range = monthRangeForFilter(months)
  const [expenses, incomes, people, categories, budgetCategories, savings] = await Promise.all([
    getExpenses(range ?? undefined),
    getIncomes(range ?? undefined),
    getPeople(),
    getExpenseCategories(),
    activeMonth ? getBudgetCategoriesForMonth(activeMonth) : Promise.resolve([] as BudgetCategoryWithTemplate[]),
    getSavings(),
  ])
  return { expenses, incomes, people, categories, budgetCategories, savings }
}

export async function loadIngresosData({ months }: { months: string[] }): Promise<IngresosSnapshot> {
  const range = monthRangeForFilter(months)
  const [incomes, people, categories] = await Promise.all([
    getIncomes(range ?? undefined),
    getPeople(),
    getIncomeCategories(),
  ])
  return { incomes, people, categories }
}

export async function loadPresupuestosData(): Promise<PresupuestosSnapshot> {
  let templates = await getBudgetTemplates()
  if (templates.length === 0) {
    const { data } = await createBudgetTemplate("Modelo Base")
    if (data) templates = await getBudgetTemplates()
  }
  const monthlyBudgets = await getMonthlyBudgets()
  return { templates, monthlyBudgets }
}

export type CompromisosSnapshot = {
  commitments: CommitmentWithRelations[]
  categories: BudgetCategoryWithTemplate[]
  paymentsMap: Record<string, CommitmentPayment[]>
}

export async function loadCompromisosData(): Promise<CompromisosSnapshot> {
  const [commitments, allCategories, payments] = await Promise.all([
    getCommitments(),
    getAllBudgetCategories(),
    getCommitmentPayments(),
  ])
  const paymentsMap: Record<string, CommitmentPayment[]> = {}
  for (const payment of payments) {
    if (!paymentsMap[payment.commitment_id]) paymentsMap[payment.commitment_id] = []
    paymentsMap[payment.commitment_id].push(payment)
  }
  return {
    commitments,
    categories: allCategories.filter((category) => !category.parent_id),
    paymentsMap,
  }
}

export type RecurringSnapshot = {
  items: RecurringCommitment[]
}

export async function loadRecurringCommitmentsData(): Promise<RecurringSnapshot> {
  const items = await getRecurringCommitments()
  return { items }
}

export type GastosFuturosSnapshot = {
  items: FutureExpenseWithRelations[]
  categories: FutureExpenseCategory[]
  people: Person[]
  savings: SavingWithRelations[]
}

export async function loadGastosFuturosData(): Promise<GastosFuturosSnapshot> {
  const [items, categories, savings, people] = await Promise.all([
    getFutureExpenses(),
    getFutureExpenseCategories(),
    getSavings().catch(() => [] as SavingWithRelations[]),
    getPeople().catch(() => [] as Person[]),
  ])
  return { items, categories, people, savings }
}

export type HuchaSnapshot = {
  savings: SavingWithRelations[]
  movementsCount: number
  categories: SavingCategory[]
  futureExpenses: FutureExpense[]
  people: Person[]
  budgetCategories: BudgetCategoryWithTemplate[]
}

export async function loadHuchaData(): Promise<HuchaSnapshot> {
  const now = new Date()
  const activeMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
  const [savings, dashboard, categories, futureExpenses, people, budgetCategories] = await Promise.all([
    getSavings(),
    getSavingsDashboard().catch(() => ({ totalAhorrado: 0, numHuchas: 0, recentMovements: [] })),
    getSavingCategories().catch(() => [] as SavingCategory[]),
    getFutureExpenses().catch(() => [] as FutureExpense[]),
    getPeople().catch(() => [] as Person[]),
    getBudgetCategoriesForMonth(activeMonth).catch(() => [] as BudgetCategoryWithTemplate[]),
  ])
  return {
    savings,
    movementsCount: dashboard.recentMovements.length,
    categories,
    futureExpenses,
    people,
    budgetCategories,
  }
}

export type MisTareasSnapshot = {
  tasks: Task[]
  categories: TaskCategory[]
}

export async function loadMisTareasData(): Promise<MisTareasSnapshot> {
  const [tasks, categories] = await Promise.all([getTasks(), getTaskCategories()])
  return { tasks, categories }
}

export type PersonalizacionSnapshot = {
  allowedUsers: AllowedUser[]
  userRole: UserRole | null
}

export async function loadPersonalizacionData(userId: string): Promise<PersonalizacionSnapshot> {
  const [allowedUsers, userRole] = await Promise.all([
    getAllowedUsers(),
    getUserRole(userId) as Promise<UserRole | null>,
  ])
  return { allowedUsers, userRole }
}

export const loadFamiliasData = getAdminOverview

export type FamiliasSnapshot = AdminOverview

export type PresupuestoDetalleSnapshot = {
  monthlyBudget: { month: string; templateName: string }
  totals: { totalIngresos: number; totalBudgeted: number; totalGastos: number; balance: number }
  roots: MonthCategoryNode[]
  people: Person[]
  allMonths: { id: string; month: string }[]
}

export async function loadPresupuestoDetalleData(id: string): Promise<PresupuestoDetalleSnapshot> {
  const [data, people, months] = await Promise.all([
    getMonthlyBudgetDashboard(id),
    getPeople(),
    getMonthlyBudgets(),
  ])
  return {
    monthlyBudget: { month: data.month, templateName: data.templateName },
    totals: {
      totalIngresos: data.totalIngresos,
      totalBudgeted: data.totalBudgeted,
      totalGastos: data.totalGastos,
      balance: data.balance,
    },
    roots: data.categories,
    people,
    allMonths: months.map((month) => ({ id: month.id, month: month.month })),
  }
}
