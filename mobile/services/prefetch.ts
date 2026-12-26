import { getMonthId } from "@/utils/format"
import { buildCacheKey, cacheScope, fetchIntoCache, type CacheTag } from "@/lib/queryCache"
import { loadDashboardData, loadGastosData, loadIngresosData, loadPresupuestosData } from "@/services/screenData"

type PrefetchContext = {
  userId: string
  workspaceId: string | null
  currency: string
}

type PrefetchTask = {
  label: string
  key: string
  tags: CacheTag[]
  loader: () => Promise<unknown>
}

const CONCURRENCY = 2
let generation = 0

export function prefetchMainScreens({ userId, workspaceId, currency }: PrefetchContext): () => void {
  const current = ++generation
  const scope = cacheScope(userId, workspaceId)
  const months = [getMonthId(new Date())]

  const tasks: PrefetchTask[] = [
    {
      label: "dashboard",
      key: buildCacheKey(scope, "dashboard", { months, currency }),
      tags: ["expenses", "incomes", "savings", "budgets"],
      loader: () => loadDashboardData({ months, currency }),
    },
    {
      label: "gastos",
      key: buildCacheKey(scope, "gastos", { months }),
      tags: ["expenses", "incomes", "savings", "budgets", "people", "categories"],
      loader: () => loadGastosData({ months }),
    },
    {
      label: "ingresos",
      key: buildCacheKey(scope, "ingresos", { months }),
      tags: ["incomes", "people", "categories"],
      loader: () => loadIngresosData({ months }),
    },
    {
      label: "presupuestos",
      key: buildCacheKey(scope, "presupuestos", {}),
      tags: ["budgets"],
      loader: () => loadPresupuestosData(),
    },
  ]

  const queue = [...tasks]
  const worker = async () => {
    while (queue.length > 0 && current === generation) {
      const task = queue.shift()
      if (!task) break
      try {
        await fetchIntoCache(task.key, scope, task.tags, task.loader)
      } catch (error) {
        console.warn("[KellyCash][Prefetch] failed", { label: task.label, error })
      }
    }
  }

  const workers = Array.from({ length: Math.min(CONCURRENCY, queue.length) }, () => worker())
  void Promise.all(workers).catch((error) => {
    console.warn("[KellyCash][Prefetch] unexpected failure", error)
  })

  return () => {
    if (generation === current) generation += 1
  }
}
