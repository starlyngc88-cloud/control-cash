"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ElementType,
} from "react"
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Landmark,
  MoreHorizontal,
  Pause,
  Pencil,
  PiggyBank,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  Search,
  ShieldCheck,
  Trash2,
  Wrench,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useHeaderActions } from "@/components/HeaderActionsContext"
import { useLanguage } from "@/i18n/useLanguage"
import { friendlyError } from "@/lib/errors"
import {
  contributionPerPeriod,
  contributionPeriodsLeft,
  cycleProgress,
  daysUntil,
  formatRecurringDate,
  getRecurringSemaforoColor,
  monthlyProvision,
  semaforoClasses,
} from "@/lib/recurring"
import {
  deleteRecurringCommitment,
  getRecurringCommitmentCategories,
  getRecurringCommitments,
  setRecurringCommitmentStatus,
} from "@/lib/recurring-db"
import { cn, todayString } from "@/lib/utils"
import type {
  RecurringCommitment,
  RecurringCommitmentCategoryItem,
  RecurringCommitmentStatus,
} from "@/types"
import { RecurringCalendar } from "./RecurringCalendar"
import { RecurringCommitmentDialog } from "./RecurringCommitmentDialog"
import { RecurringPaymentDialog } from "./RecurringPaymentDialog"
import { RecurringSemaforo } from "./RecurringSemaforo"

const DEFAULT_CATEGORY_ICON = MoreHorizontal
const CATEGORY_ICONS: Record<string, ElementType> = {
  seguros: ShieldCheck,
  mantenimiento: Wrench,
  impuestos: Landmark,
  suscripciones: Repeat,
  otros: MoreHorizontal,
}

function normalizeCategoryKey(name: string) {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
}

type StatusFilter = "all" | RecurringCommitmentStatus

function statusClasses(status: RecurringCommitmentStatus) {
  switch (status) {
    case "active":
      return "bg-emerald-50 text-emerald-600"
    case "paused":
      return "bg-slate-100 text-slate-500"
    case "paid":
      return "bg-indigo-50 text-indigo-600"
    default:
      return "bg-slate-100 text-slate-500"
  }
}

export function RecurringCommitmentsView() {
  const { t, fmt } = useLanguage()
  const dict = t.recurringCommitments
  const { setActions } = useHeaderActions()

  const [commitments, setCommitments] = useState<RecurringCommitment[]>([])
  const [categories, setCategories] = useState<RecurringCommitmentCategoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [openForm, setOpenForm] = useState(false)
  const [editing, setEditing] = useState<RecurringCommitment | null>(null)
  const [openPayment, setOpenPayment] = useState(false)
  const [paymentTarget, setPaymentTarget] = useState<RecurringCommitment | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<RecurringCommitment | null>(null)

  const today = todayString()

  const load = useCallback(async () => {
    try {
      setError("")
      const rows = await getRecurringCommitments()
      setCommitments(rows)
      try {
        const cats = await getRecurringCommitmentCategories()
        setCategories(cats)
      } catch {
        setCategories([])
      }
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void (async () => {
      await load()
    })()
  }, [load])

  const openNew = useCallback(() => {
    setEditing(null)
    setOpenForm(true)
  }, [])

  useEffect(() => {
    setActions(
      <button
        onClick={openNew}
        className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2 rounded-lg text-sm font-medium shadow-sm shadow-indigo-200 transition-colors flex items-center gap-2"
      >
        <Plus className="size-4" />
        {dict.newTitle}
      </button>
    )
    return () => setActions(null)
  }, [dict.newTitle, openNew, setActions])

  const showSuccess = (message: string) => {
    setSuccess(message)
    setTimeout(() => setSuccess(""), 3000)
  }

  const activeCommitments = useMemo(
    () => commitments.filter((commitment) => commitment.status === "active"),
    [commitments]
  )

  const totals = useMemo(
    () => ({
      target: activeCommitments.reduce(
        (sum, commitment) => sum + Number(commitment.target_amount),
        0
      ),
      saved: activeCommitments.reduce(
        (sum, commitment) => sum + Number(commitment.saved_amount),
        0
      ),
      monthly: activeCommitments.reduce(
        (sum, commitment) => sum + monthlyProvision(commitment, today),
        0
      ),
      urgent: activeCommitments.filter(
        (commitment) => getRecurringSemaforoColor(commitment, today) === "red"
      ).length,
    }),
    [activeCommitments, today]
  )

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()

    return commitments
      .filter((commitment) => {
        if (statusFilter !== "all" && commitment.status !== statusFilter) return false
        if (selectedDate && commitment.next_due_date !== selectedDate) return false
        if (
          query &&
          !commitment.name.toLowerCase().includes(query) &&
          !commitment.description.toLowerCase().includes(query)
        ) {
          return false
        }
        return true
      })
      .sort((a, b) => a.next_due_date.localeCompare(b.next_due_date))
  }, [commitments, search, statusFilter, selectedDate])

  const openEdit = (commitment: RecurringCommitment) => {
    setEditing(commitment)
    setOpenForm(true)
  }

  const openPay = (commitment: RecurringCommitment) => {
    setPaymentTarget(commitment)
    setOpenPayment(true)
  }

  const handleStatus = async (
    commitment: RecurringCommitment,
    status: RecurringCommitmentStatus
  ) => {
    setSubmitting(true)
    try {
      const updated = await setRecurringCommitmentStatus(commitment.id, status)
      setCommitments((current) =>
        current.map((item) => (item.id === commitment.id ? updated : item))
      )
      showSuccess(dict.successSaved)
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setSubmitting(true)
    try {
      await deleteRecurringCommitment(deleteTarget.id)
      setCommitments((current) =>
        current.filter((item) => item.id !== deleteTarget.id)
      )
      setDeleteTarget(null)
      showSuccess(dict.successDeleted)
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleSaved = async () => {
    await load()
    showSuccess(dict.successSaved)
  }

  const handlePaid = async () => {
    await load()
    showSuccess(dict.successPaid)
  }

  const statusLabel = (status: RecurringCommitmentStatus) => {
    if (status === "active") return dict.statusActive
    if (status === "paused") return dict.statusPaused
    return dict.statusPaid
  }

  if (loading) return <p className="text-muted-foreground">{t.common.loading}</p>

  return (
    <div>
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 dark:bg-red-900/20 dark:border-red-800 px-4 py-3 text-sm text-red-700 dark:text-red-300 mb-4">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-green-200 bg-green-50 dark:bg-green-900/20 dark:border-green-800 px-4 py-3 text-sm text-green-700 dark:text-green-300 mb-4">
          {success}
        </div>
      )}

      <div className="grid gap-2 md:grid-cols-4 mb-3">
        <div className="bg-white rounded-xl p-3 border border-slate-100 shadow-sm">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-[10px] font-medium text-slate-500 mb-0.5">
                {dict.totalTarget}
              </p>
              <h3 className="text-lg font-bold text-slate-800 tabular-nums">
                {fmt(totals.target)}
              </h3>
            </div>
            <div className="p-1.5 bg-indigo-50 rounded-lg text-indigo-600">
              <Calendar className="size-3.5" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-3 border border-slate-100 shadow-sm">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-[10px] font-medium text-slate-500 mb-0.5">
                {dict.totalSaved}
              </p>
              <h3 className="text-lg font-bold text-emerald-600 tabular-nums">
                {fmt(totals.saved)}
              </h3>
            </div>
            <div className="p-1.5 bg-emerald-50 rounded-lg text-emerald-600">
              <PiggyBank className="size-3.5" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-3 border border-slate-100 shadow-sm">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-[10px] font-medium text-slate-500 mb-0.5">
                {dict.provisionThisMonth}
              </p>
              <h3 className="text-lg font-bold text-indigo-600 tabular-nums">
                {fmt(totals.monthly)}
              </h3>
            </div>
            <div className="p-1.5 bg-indigo-50 rounded-lg text-indigo-600">
              <Repeat className="size-3.5" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-3 border border-slate-100 shadow-sm">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-[10px] font-medium text-slate-500 mb-0.5">
                {dict.urgent}
              </p>
              <h3 className="text-lg font-bold text-red-600 tabular-nums">
                {totals.urgent}
              </h3>
            </div>
            <div className="p-1.5 bg-red-50 rounded-lg text-red-600">
              <AlertTriangle className="size-3.5" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-3 mb-3">
        <div className="bg-white rounded-xl p-3 border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-semibold text-slate-700">
              {dict.calendarTitle}
            </h3>
            {selectedDate && (
              <button
                onClick={() => setSelectedDate(null)}
                className="text-[10px] text-indigo-600 hover:underline"
              >
                {dict.filterAll}
              </button>
            )}
          </div>
          <RecurringCalendar
            commitments={commitments}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
          />
          <div className="mt-3">
            <RecurringSemaforo commitments={commitments} today={today} />
          </div>
        </div>

        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-50 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-semibold text-slate-700">{dict.title}</h3>
              <span className="text-[10px] text-slate-400">
                ({filtered.length})
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder={dict.searchPlaceholder}
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="w-44 pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value as StatusFilter)
                }
                className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="all">{dict.filterAll}</option>
                <option value="active">{dict.filterActive}</option>
                <option value="paused">{dict.filterPaused}</option>
                <option value="paid">{dict.filterPaid}</option>
              </select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="p-5 text-center text-xs text-slate-500">
              {dict.empty}
            </div>
          ) : (
            <div>
              {filtered.map((commitment) => {
                const color = getRecurringSemaforoColor(commitment, today)
                const classes = semaforoClasses(color)
                const Icon =
                  CATEGORY_ICONS[normalizeCategoryKey(commitment.category)] ??
                  DEFAULT_CATEGORY_ICON
                const progress = cycleProgress(commitment, today)
                const perPeriod = contributionPerPeriod(commitment, today)
                const periodsLeft = contributionPeriodsLeft(
                  commitment.next_due_date,
                  commitment.contribution_frequency ?? "monthly",
                  today
                )
                const periodLabel =
                  (commitment.contribution_frequency ?? "monthly") === "weekly"
                    ? dict.contributionWeekly
                    : (commitment.contribution_frequency ?? "monthly") === "biweekly"
                      ? dict.contributionBiweekly
                      : dict.monthlySaving
                const days = daysUntil(commitment.next_due_date, today)
                const saved = Number(commitment.saved_amount)
                const target = Number(commitment.target_amount)

                return (
                  <div
                    key={commitment.id}
                    className="flex flex-col gap-3 px-4 py-3 hover:bg-slate-50 transition-colors border-b border-slate-100 last:border-b-0 md:flex-row md:items-center"
                  >
                    <div className="flex items-start gap-2.5 flex-1 min-w-0">
                      <span
                        className={cn(
                          "mt-0.5 flex size-7 items-center justify-center rounded-lg shrink-0",
                          classes.bg,
                          classes.text
                        )}
                      >
                        <Icon className="size-3.5" />
                      </span>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-xs font-semibold text-slate-900 truncate">
                            {commitment.name}
                          </p>
                          <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-500">
                            {dict.categories[commitment.category as keyof typeof dict.categories] ?? commitment.category}
                          </span>
                          <span
                            className={cn(
                              "text-[9px] px-1.5 py-0.5 rounded-full",
                              statusClasses(commitment.status)
                            )}
                          >
                            {statusLabel(commitment.status)}
                          </span>
                        </div>

                        <p className="text-[10px] text-slate-500">
                          {dict.nextDue}: {formatRecurringDate(commitment.next_due_date)}
                          {days >= 0
                            ? ` · ${days === 0 ? "hoy" : `${days} días`}`
                            : " · vencido"}
                        </p>

                        <p className="text-[10px] text-slate-400">
                          {periodLabel}:{" "}
                          <span className="font-semibold text-slate-600 tabular-nums">
                            {fmt(perPeriod)}
                          </span>{" "}
                          · {dict.periodsLeft}: {periodsLeft}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="w-32">
                        <div className="flex justify-between text-[9px] text-slate-400 mb-0.5">
                          <span className="tabular-nums">
                            {fmt(saved)} / {fmt(target)}
                          </span>
                          <span className="tabular-nums">
                            {Math.round(progress.progress * 100)}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={cn(
                              "h-full rounded-full",
                              saved >= target ? "bg-emerald-500" : "bg-indigo-500"
                            )}
                            style={{
                              width: `${Math.min(100, progress.progress * 100)}%`,
                            }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-0.5">
                        {commitment.status === "active" && (
                          <button
                            title={dict.markPaid}
                            onClick={() => openPay(commitment)}
                            className="text-slate-400 hover:text-green-600 transition-colors p-0.5"
                          >
                            <CheckCircle2 className="size-3" />
                          </button>
                        )}
                        {commitment.status === "paid" && (
                          <button
                            title={dict.renew}
                            onClick={() => openPay(commitment)}
                            className="text-slate-400 hover:text-indigo-600 transition-colors p-0.5"
                          >
                            <RefreshCw className="size-3" />
                          </button>
                        )}
                        {commitment.status === "active" ? (
                          <button
                            title={dict.pause}
                            disabled={submitting}
                            onClick={() => handleStatus(commitment, "paused")}
                            className="text-slate-400 hover:text-amber-600 transition-colors p-0.5"
                          >
                            <Pause className="size-3" />
                          </button>
                        ) : commitment.status === "paused" ? (
                          <button
                            title={dict.resume}
                            disabled={submitting}
                            onClick={() => handleStatus(commitment, "active")}
                            className="text-slate-400 hover:text-emerald-600 transition-colors p-0.5"
                          >
                            <Play className="size-3" />
                          </button>
                        ) : null}
                        <button
                          title={dict.saveChanges}
                          onClick={() => openEdit(commitment)}
                          className="text-slate-400 hover:text-indigo-600 transition-colors p-0.5"
                        >
                          <Pencil className="size-3" />
                        </button>
                        <button
                          title={dict.deleteTitle}
                          onClick={() => setDeleteTarget(commitment)}
                          className="text-slate-400 hover:text-rose-600 transition-colors p-0.5"
                        >
                          <Trash2 className="size-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      <RecurringCommitmentDialog
        open={openForm}
        onOpenChange={setOpenForm}
        editing={editing}
        onSaved={handleSaved}
      />

      <RecurringPaymentDialog
        open={openPayment}
        onOpenChange={setOpenPayment}
        commitment={paymentTarget}
        onPaid={handlePaid}
      />

      <Dialog
        open={!!deleteTarget}
        onOpenChange={(value) => {
          if (!value) setDeleteTarget(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{dict.deleteTitle}</DialogTitle>
            <p className="text-xs text-slate-500 mt-1">{dict.deleteConfirm}</p>
          </DialogHeader>

          <div className="space-y-4">
            <div className="bg-rose-50 rounded-lg p-4 text-sm text-rose-700">
              ¿Eliminar <strong>{deleteTarget?.name}</strong>?
            </div>

            <div className="flex justify-end gap-2">
              <DialogClose
                render={
                  <Button variant="outline" type="button">
                    Cancelar
                  </Button>
                }
              />
              <Button
                variant="destructive"
                onClick={confirmDelete}
                disabled={submitting}
              >
                {submitting ? "Eliminando..." : "Eliminar"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
