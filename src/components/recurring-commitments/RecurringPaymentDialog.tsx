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
import {
  addMonthsToDateString,
  contributionPerPeriod,
  formatRecurringDate,
  recurrenceMonths,
} from "@/lib/recurring"
import { markRecurringCommitmentPaid } from "@/lib/recurring-db"
import { todayString } from "@/lib/utils"
import type { RecurringCommitment } from "@/types"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  commitment: RecurringCommitment | null
  onPaid: () => void
}

export function RecurringPaymentDialog({
  open,
  onOpenChange,
  commitment,
  onPaid,
}: Props) {
  const { t, fmt } = useLanguage()
  const dict = t.recurringCommitments

  const [paidDate, setPaidDate] = useState(todayString())
  const [renew, setRenew] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!open) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPaidDate(todayString())
    setRenew(true)
    setError("")
  }, [open, commitment])

  const preview = useMemo(() => {
    if (!commitment) return null
    const months = recurrenceMonths(commitment.frequency, commitment.custom_months)
    const nextDueDate = addMonthsToDateString(commitment.next_due_date, months)
    const perPeriod = contributionPerPeriod(
      { ...commitment, saved_amount: 0, next_due_date: nextDueDate },
      paidDate
    )
    return { months, nextDueDate, perPeriod }
  }, [commitment, paidDate])

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!commitment) return

    setSubmitting(true)
    setError("")
    try {
      await markRecurringCommitmentPaid(commitment.id, { paidDate, renew })
      onOpenChange(false)
      onPaid()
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
          <DialogTitle>{dict.paymentTitle}</DialogTitle>
          <p className="text-xs text-slate-500 mt-1">
            {commitment?.name ?? ""}
          </p>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="bg-slate-50 rounded-lg p-4 space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500">{dict.targetAmount}</span>
              <span className="font-semibold text-slate-800 tabular-nums">
                {fmt(Number(commitment?.target_amount ?? 0))}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500">{dict.savedAmount}</span>
              <span className="font-semibold text-emerald-600 tabular-nums">
                {fmt(Number(commitment?.saved_amount ?? 0))}
              </span>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="recurringPaidDate" className="text-sm font-medium text-slate-700">
                {dict.paymentDate}
              </Label>
              <Input
                id="recurringPaidDate"
                type="date"
                value={paidDate}
                onChange={(event) => setPaidDate(event.target.value)}
                required
              />
            </div>

            <label className="flex items-start gap-2 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={renew}
                onChange={(event) => setRenew(event.target.checked)}
                className="mt-0.5 size-3.5 accent-indigo-600"
              />
              <span>{dict.renewAutomatically}</span>
            </label>

            {renew && preview ? (
              <div className="rounded-lg border bg-indigo-50 border-indigo-200 p-3 text-xs text-indigo-800 space-y-1">
                <p>
                  <span className="font-medium">{dict.nextCyclePreview}:</span>{" "}
                  {formatRecurringDate(preview.nextDueDate)}
                </p>
                <p>
                  <span className="font-medium">{dict.monthlySaving}:</span>{" "}
                  {fmt(preview.perPeriod)}
                </p>
              </div>
            ) : (
              <div className="rounded-lg border bg-slate-50 border-slate-200 p-3 text-xs text-slate-600">
                {dict.payWithoutRenew}
              </div>
            )}

            {error && <p className="text-xs text-red-600">{error}</p>}
          </div>

          <div className="flex justify-end gap-2">
            <DialogClose render={<Button variant="outline" type="button">Cancelar</Button>} />
            <Button type="submit" disabled={submitting} className="bg-emerald-600 hover:bg-emerald-700">
              {submitting ? "Registrando..." : dict.markPaid}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
