"use client"

import { cn } from "@/lib/utils"
import { getRecurringSemaforoColor, semaforoClasses } from "@/lib/recurring"
import { useLanguage } from "@/i18n/useLanguage"
import type { RecurringCommitment } from "@/types"

type Props = {
  commitments: RecurringCommitment[]
  today: string
}

export function RecurringSemaforo({ commitments, today }: Props) {
  const { t } = useLanguage()
  const dict = t.recurringCommitments

  const counts = { red: 0, yellow: 0, green: 0 }
  for (const commitment of commitments) {
    if (commitment.status !== "active") continue
    const color = getRecurringSemaforoColor(commitment, today)
    if (color === "red") counts.red += 1
    else if (color === "yellow") counts.yellow += 1
    else if (color === "green") counts.green += 1
  }

  const items = [
    { key: "red" as const, label: dict.urgent, count: counts.red },
    { key: "yellow" as const, label: dict.upcoming, count: counts.yellow },
    { key: "green" as const, label: dict.onTrack, count: counts.green },
  ]

  return (
    <div className="flex flex-wrap items-center gap-2">
      {items.map((item) => {
        const classes = semaforoClasses(item.key)
        return (
          <div
            key={item.key}
            className={cn(
              "flex items-center gap-1.5 rounded-full px-2 py-1",
              classes.bg
            )}
          >
            <span className={cn("size-1.5 rounded-full", classes.dot)} />
            <span className={cn("text-[10px] font-medium", classes.text)}>
              {item.label}
            </span>
            <span className="text-[10px] font-bold text-slate-700 tabular-nums">
              {item.count}
            </span>
          </div>
        )
      })}
    </div>
  )
}
