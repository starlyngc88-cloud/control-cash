"use client"

import { GastosFuturosTabs } from "@/components/gastos-futuros/GastosFuturosTabs"
import { RecurringCommitmentsView } from "@/components/recurring-commitments/RecurringCommitmentsView"

export default function RecurrentesPage() {
  return (
    <div>
      <GastosFuturosTabs />
      <RecurringCommitmentsView />
    </div>
  )
}
