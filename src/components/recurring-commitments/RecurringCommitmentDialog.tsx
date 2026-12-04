"use client"

import { useEffect, useMemo, useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useLanguage } from "@/i18n/useLanguage"
import { friendlyError } from "@/lib/errors"
import { monthsLeft } from "@/lib/recurring"
import { todayString } from "@/lib/utils"
import {
  createRecurringCommitment,
  updateRecurringCommitment,
} from "@/lib/recurring-db"
import type { RecurringCommitmentInput } from "@/lib/validation"
import type {
  RecurringCommitment,
  RecurringCommitmentCategory,
  RecurringCommitmentFrequency,
  RecurringCommitmentStatus,
} from "@/types"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  editing: RecurringCommitment | null
  onSaved: () => void
}

const CATEGORY_OPTIONS: RecurringCommitmentCategory[] = [
  "seguros",
  "mantenimiento",
  "impuestos",
  "suscripciones",
  "otros",
]

const FREQUENCY_OPTIONS: RecurringCommitmentFrequency[] = [
  "monthly",
  "quarterly",
  "semiannual",
  "annual",
  "custom",
]

const STATUS_OPTIONS: RecurringCommitmentStatus[] = ["active", "paused", "paid"]

export function RecurringCommitmentDialog({
  open,
  onOpenChange,
  editing,
  onSaved,
}: Props) {
  const { t, fmt } = useLanguage()
  const dict = t.recurringCommitments

  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [category, setCategory] = useState<RecurringCommitmentCategory>("seguros")
  const [targetAmount, setTargetAmount] = useState("")
  const [savedAmount, setSavedAmount] = useState("0")
  const [nextDueDate, setNextDueDate] = useState("")
  const [frequency, setFrequency] = useState<RecurringCommitmentFrequency>("annual")
  const [customMonths, setCustomMonths] = useState("")
  const [status, setStatus] = useState<RecurringCommitmentStatus>("active")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!open) return

    if (editing) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setName(editing.name)
      setDescription(editing.description ?? "")
      setCategory(editing.category)
      setTargetAmount(String(editing.target_amount))
      setSavedAmount(String(editing.saved_amount))
      setNextDueDate(editing.next_due_date)
      setFrequency(editing.frequency)
      setCustomMonths(editing.custom_months ? String(editing.custom_months) : "")
      setStatus(editing.status)
    } else {
      setName("")
      setDescription("")
      setCategory("seguros")
      setTargetAmount("")
      setSavedAmount("0")
      setNextDueDate("")
      setFrequency("annual")
      setCustomMonths("")
      setStatus("active")
    }

    setError("")
  }, [open, editing])

  const preview = useMemo(() => {
    const target = parseFloat(targetAmount)
    const saved = parseFloat(savedAmount || "0")
    if (!target || !nextDueDate) return null
    const months = monthsLeft(nextDueDate)
    const remaining = Math.max(0, target - saved)
    return { monthly: remaining / months, months }
  }, [targetAmount, savedAmount, nextDueDate])

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError("")

    if (!name.trim() || !targetAmount || !nextDueDate) {
      setError("Completá el nombre, el monto objetivo y la fecha de vencimiento.")
      return
    }

    if (frequency === "custom" && !customMonths) {
      setError(dict.customMonths + ": indicá un número de meses.")
      return
    }

    setSubmitting(true)
    try {
      const input: RecurringCommitmentInput = {
        name: name.trim(),
        description,
        category,
        target_amount: parseFloat(targetAmount),
        saved_amount: savedAmount ? parseFloat(savedAmount) : 0,
        next_due_date: nextDueDate,
        frequency,
        custom_months:
          frequency === "custom" ? parseInt(customMonths, 10) : null,
        cycle_start_date: editing?.cycle_start_date ?? todayString(),
        status,
        last_paid_date: editing?.last_paid_date ?? null,
      }

      if (editing) {
        await updateRecurringCommitment(editing.id, input)
      } else {
        await createRecurringCommitment(input)
      }

      onOpenChange(false)
      onSaved()
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{editing ? dict.editTitle : dict.newTitle}</DialogTitle>
          <p className="text-xs text-slate-500 mt-1">
            Programá el pago y calculá el ahorro mensual necesario.
          </p>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="bg-slate-50 rounded-lg p-4 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="recurringName" className="text-sm font-medium text-slate-700">
                {dict.name}
              </Label>
              <Input
                id="recurringName"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={dict.namePlaceholder}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="recurringDescription" className="text-sm font-medium text-slate-700">
                {dict.description}
              </Label>
              <Input
                id="recurringDescription"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder={dict.descriptionPlaceholder}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="recurringCategory" className="text-sm font-medium text-slate-700">
                  {dict.category}
                </Label>
                <select
                  id="recurringCategory"
                  value={category}
                  onChange={(event) =>
                    setCategory(event.target.value as RecurringCommitmentCategory)
                  }
                  className="flex h-9 w-full rounded-lg border border-input bg-white px-3 py-1.5 text-sm shadow-xs transition-colors appearance-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 outline-none"
                >
                  {CATEGORY_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {dict.categories[option]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="recurringStatus" className="text-sm font-medium text-slate-700">
                  {dict.status}
                </Label>
                <select
                  id="recurringStatus"
                  value={status}
                  onChange={(event) =>
                    setStatus(event.target.value as RecurringCommitmentStatus)
                  }
                  className="flex h-9 w-full rounded-lg border border-input bg-white px-3 py-1.5 text-sm shadow-xs transition-colors appearance-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 outline-none"
                >
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option === "active"
                        ? dict.statusActive
                        : option === "paused"
                          ? dict.statusPaused
                          : dict.statusPaid}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="recurringTarget" className="text-sm font-medium text-slate-700">
                  {dict.targetAmount}
                </Label>
                <Input
                  id="recurringTarget"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={targetAmount}
                  onChange={(event) => setTargetAmount(event.target.value)}
                  placeholder="0.00"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="recurringSaved" className="text-sm font-medium text-slate-700">
                  {dict.savedAmount}
                </Label>
                <Input
                  id="recurringSaved"
                  type="number"
                  step="0.01"
                  min="0"
                  value={savedAmount}
                  onChange={(event) => setSavedAmount(event.target.value)}
                  placeholder="0.00"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="recurringDueDate" className="text-sm font-medium text-slate-700">
                  {dict.nextDueDate}
                </Label>
                <Input
                  id="recurringDueDate"
                  type="date"
                  value={nextDueDate}
                  onChange={(event) => setNextDueDate(event.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="recurringFrequency" className="text-sm font-medium text-slate-700">
                  {dict.frequency}
                </Label>
                <select
                  id="recurringFrequency"
                  value={frequency}
                  onChange={(event) =>
                    setFrequency(event.target.value as RecurringCommitmentFrequency)
                  }
                  className="flex h-9 w-full rounded-lg border border-input bg-white px-3 py-1.5 text-sm shadow-xs transition-colors appearance-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 outline-none"
                >
                  {FREQUENCY_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {dict.frequencies[option]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {frequency === "custom" && (
              <div className="space-y-1.5">
                <Label htmlFor="recurringCustomMonths" className="text-sm font-medium text-slate-700">
                  {dict.customMonths}
                </Label>
                <Input
                  id="recurringCustomMonths"
                  type="number"
                  min="1"
                  max="120"
                  step="1"
                  value={customMonths}
                  onChange={(event) => setCustomMonths(event.target.value)}
                  placeholder="Ej: 18"
                  required
                />
              </div>
            )}

            {preview && (
              <div className="rounded-lg border bg-amber-50 border-amber-200 p-3 text-sm text-amber-800">
                Necesitás ahorrar <strong>{fmt(preview.monthly)}</strong> por mes
                durante <strong>{preview.months} meses</strong>.
              </div>
            )}

            {error && <p className="text-xs text-red-600">{error}</p>}
          </div>

          <div className="flex justify-end gap-2">
            <DialogClose render={<Button variant="outline" type="button">Cancelar</Button>} />
            <Button type="submit" disabled={submitting}>
              {submitting
                ? "Guardando..."
                : editing
                  ? dict.saveChanges
                  : dict.save}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
