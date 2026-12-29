export interface Person {
  id: string
  name: string
  created_at: string
}

export interface IncomeCategory {
  id: string
  name: string
  created_at: string
}

export interface Income {
  id: string
  person_id: string
  amount: number
  description: string
  date: string
  category_id: string | null
  created_at: string
}

export type ExpenseCategoryTab = "categoria" | "disponible" | "hucha" | "wallet"

export interface ExpenseCategory {
  id: string
  name: string
  tab?: ExpenseCategoryTab | null
  created_at: string
}

export interface Expense {
  id: string
  person_id: string
  amount: number
  description: string
  date: string
  created_at: string
  budget_category_id?: string | null
  expense_category_id?: string | null
  saving_id?: string | null
}

export interface BudgetTemplate {
  id: string
  name: string
  created_at: string
}

export interface BudgetCategory {
  id: string
  template_id: string | null
  monthly_budget_id?: string | null
  name: string
  budgeted: number
  parent_id: string | null
  is_paid?: boolean
}

export interface MonthlyBudget {
  id: string
  template_id: string
  month: string
  created_at: string
}

export interface SavingCategory {
  id: string
  name: string
  created_at: string
}

export interface Saving {
  id: string
  name: string
  description: string
  current_amount: number
  category_id: string | null
  created_at: string
}

export interface FutureExpenseCategory {
  id: string
  name: string
  created_at: string
}

export interface FutureExpense {
  id: string
  title: string
  description: string
  category: string
  category_id: string | null
  expected_amount: number
  expected_date: string
  status: "planned" | "completed" | "cancelled"
  saving_id?: string | null
  created_at: string
}

export interface SavingMovement {
  id: string
  saving_id: string
  type: "income" | "withdrawal"
  amount: number
  notes: string
  movement_date: string
  expense_id?: string | null
  origin?: string | null
  created_at: string
}

export interface Commitment {
  id: string
  name: string
  description: string
  total_amount: number
  current_balance: number
  category_id: string | null
  created_at: string
}

export interface AllowedUser {
  id: string
  email: string
  active: boolean
  created_at: string
}

export interface UserRole {
  id: string
  user_id: string
  role: "admin" | "user"
  created_at: string
}

export type WorkspaceKind = "family" | "business" | "personal"

export interface Workspace {
  id: string
  name: string
  kind: WorkspaceKind
  currency: "COP" | "EUR"
  language: "standard" | "kellycaribe"
  created_by: string | null
  created_at: string
}

export type WorkspaceMemberRole = "owner" | "member"

export interface WorkspaceMember {
  id: string
  workspace_id: string
  user_id: string
  email: string
  role: WorkspaceMemberRole
  status: "active" | "inactive"
  is_default: boolean
  created_at: string
}

export interface UserProfile {
  user_id: string
  email: string
  is_root: boolean
  must_change_password: boolean
  active_workspace_id: string | null
  created_at: string
}

export interface CommitmentPayment {
  id: string
  commitment_id: string
  amount: number
  capital_amount: number
  date: string
  notes: string
  created_at: string
}

export interface AmortizationSchedule {
  id: string
  commitment_id: string
  payment_date: string
  cuota: number
  capital: number
  interest: number
  fees: number
  remaining_balance: number
  is_paid: boolean
  created_at: string
}

export type TaskStatus = "pending" | "in_progress" | "done"

export type TaskPriority = "low" | "medium" | "high"

export type TaskSyncStatus = "pending" | "synced"

export interface TaskCategory {
  id: string
  user_id: string
  name: string
  created_at: string
}

export interface Task {
  id: string
  user_id: string
  title: string
  description: string
  status: TaskStatus
  priority: TaskPriority
  category_id: string | null
  due_date: string | null
  created_at: string
  updated_at: string
  completed_at: string | null
  deleted_at: string | null
  sync_status: TaskSyncStatus
  version: number
}

export type RecurringCommitmentFrequency =
  | "monthly"
  | "quarterly"
  | "semiannual"
  | "annual"
  | "custom"

export type RecurringContributionFrequency = "monthly" | "biweekly" | "weekly"

export type RecurringCommitmentStatus = "active" | "paid" | "paused"

export interface RecurringCommitmentCategoryItem {
  id: string
  user_id: string
  name: string
  created_at: string
}

export interface RecurringCommitment {
  id: string
  user_id: string
  name: string
  description: string
  category: string
  target_amount: number
  saved_amount: number
  next_due_date: string
  frequency: RecurringCommitmentFrequency
  custom_months: number | null
  contribution_frequency: RecurringContributionFrequency
  cycle_start_date: string
  status: RecurringCommitmentStatus
  last_paid_date: string | null
  created_at: string
  updated_at: string
}
