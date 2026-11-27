"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type ElementType, type FormEvent } from "react"
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  ListTodo,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Search,
  Tag,
  Trash2,
} from "lucide-react"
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
import { Textarea } from "@/components/ui/textarea"
import { Tooltip } from "@/components/ui/tooltip"
import { useHeaderActions } from "@/components/HeaderActionsContext"
import { TaskCategoryManager } from "@/components/tasks/TaskCategoryManager"
import { useTasks } from "@/components/tasks/TasksProvider"
import { useLanguage } from "@/i18n/useLanguage"
import { cn } from "@/lib/utils"
import { friendlyError } from "@/lib/errors"
import type { Task, TaskPriority, TaskStatus } from "@/types"

const STATUS_ORDER: TaskStatus[] = ["pending", "in_progress", "done"]
const PRIORITY_ORDER: TaskPriority[] = ["high", "medium", "low"]

const statusIcons: Record<TaskStatus, ElementType> = {
  pending: ListTodo,
  in_progress: Clock,
  done: CheckCircle2,
}

const statusStyles: Record<TaskStatus, { dot: string; tile: string }> = {
  pending: { dot: "bg-indigo-500", tile: "bg-indigo-50 text-indigo-600" },
  in_progress: { dot: "bg-amber-500", tile: "bg-amber-50 text-amber-600" },
  done: { dot: "bg-emerald-500", tile: "bg-emerald-50 text-emerald-600" },
}

const priorityStyles: Record<TaskPriority, { badge: string; dot: string }> = {
  high: { badge: "bg-rose-50 text-rose-600 border-rose-200", dot: "bg-rose-500" },
  medium: { badge: "bg-amber-50 text-amber-600 border-amber-200", dot: "bg-amber-500" },
  low: { badge: "bg-slate-100 text-slate-500 border-slate-200", dot: "bg-slate-400" },
}

function todayKey(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function isOverdue(task: Task): boolean {
  return task.status !== "done" && task.due_date !== null && task.due_date < todayKey()
}

function formatDueDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number)
  if (!year || !month || !day) return value
  const date = new Date(year, month - 1, day)
  const sameYear = date.getFullYear() === new Date().getFullYear()
  return date.toLocaleDateString(
    "es-CO",
    sameYear
      ? { day: "2-digit", month: "short" }
      : { day: "2-digit", month: "short", year: "numeric" }
  )
}

function compareTasks(a: Task, b: Task): number {
  const aDue = a.due_date ?? "9999-12-31"
  const bDue = b.due_date ?? "9999-12-31"
  if (aDue !== bDue) return aDue < bDue ? -1 : 1
  return PRIORITY_ORDER.indexOf(a.priority) - PRIORITY_ORDER.indexOf(b.priority)
}

type TaskCategoryGroup = {
  key: string
  name: string
  categoryId: string | null
  tasks: Task[]
}

export default function MisTareasPage() {
  const { t } = useLanguage()
  const dict = t.misTareas
  const { tasks, categories, loaded, loadError, createTask, updateTask, setTaskStatus, deleteTask } = useTasks()
  const { setActions } = useHeaderActions()

  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<TaskStatus[]>([])
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | "all">("all")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set())
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Task | null>(null)
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [priority, setPriority] = useState<TaskPriority>("medium")
  const [categoryId, setCategoryId] = useState("")
  const [dueDate, setDueDate] = useState("")
  const [formError, setFormError] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null)
  const [success, setSuccess] = useState("")
  const [error, setError] = useState("")
  const successTimer = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (successTimer.current) window.clearTimeout(successTimer.current)
    }
  }, [])

  const showSuccess = useCallback((message: string) => {
    setSuccess(message)
    if (successTimer.current) window.clearTimeout(successTimer.current)
    successTimer.current = window.setTimeout(() => setSuccess(""), 3000)
  }, [])

  const openNew = useCallback(() => {
    setEditing(null)
    setTitle("")
    setDescription("")
    setPriority("medium")
    setCategoryId("")
    setDueDate("")
    setFormError("")
    setOpen(true)
  }, [])

  useEffect(() => {
    setActions(
      <button
        onClick={openNew}
        className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2 rounded-lg text-sm font-medium shadow-sm shadow-indigo-200 transition-colors flex items-center gap-2"
      >
        <Plus className="size-4" />
        {dict.newTask}
      </button>
    )
    return () => setActions(null)
  }, [dict.newTask, openNew, setActions])

  const openEdit = (task: Task) => {
    setEditing(task)
    setTitle(task.title)
    setDescription(task.description)
    setPriority(task.priority)
    setCategoryId(task.category_id ?? "")
    setDueDate(task.due_date ?? "")
    setFormError("")
    setOpen(true)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError("")
    setError("")
    if (!title.trim()) {
      setFormError(dict.titleRequired)
      return
    }
    setSubmitting(true)
    try {
      const draft = {
        title: title.trim(),
        description: description.trim(),
        priority,
        categoryId: categoryId || null,
        dueDate: dueDate || null,
      }
      if (editing) {
        await updateTask(editing.id, draft)
        showSuccess(dict.successUpdated)
      } else {
        await createTask(draft)
        showSuccess(dict.successCreated)
      }
      setOpen(false)
      setEditing(null)
    } catch (err) {
      setFormError(friendlyError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleStatusChange = async (task: Task, status: TaskStatus) => {
    try {
      await setTaskStatus(task.id, status)
      showSuccess(dict.successStatus)
    } catch (err) {
      setError(friendlyError(err))
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await deleteTask(deleteTarget.id)
      showSuccess(dict.successDeleted)
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setDeleteTarget(null)
    }
  }

  const stats = useMemo(() => {
    return {
      pending: tasks.filter((task) => task.status === "pending").length,
      inProgress: tasks.filter((task) => task.status === "in_progress").length,
      done: tasks.filter((task) => task.status === "done").length,
      overdue: tasks.filter(isOverdue).length,
    }
  }, [tasks])

  const categoryNameById = useMemo(
    () => new Map(categories.map((category) => [category.id, category.name])),
    [categories]
  )

  const baseFiltered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return tasks.filter((task) => {
      if (priorityFilter !== "all" && task.priority !== priorityFilter) return false
      if (categoryFilter === "general") {
        if (task.category_id) return false
      } else if (categoryFilter !== "all" && task.category_id !== categoryFilter) {
        return false
      }
      if (!query) return true
      const categoryName = task.category_id
        ? categoryNameById.get(task.category_id) ?? ""
        : dict.general
      return (
        task.title.toLowerCase().includes(query) ||
        task.description.toLowerCase().includes(query) ||
        categoryName.toLowerCase().includes(query)
      )
    })
  }, [tasks, search, priorityFilter, categoryFilter, categoryNameById, dict.general])

  const tabCounts = useMemo(
    () => ({
      all: baseFiltered.length,
      pending: baseFiltered.filter((task) => task.status === "pending").length,
      in_progress: baseFiltered.filter((task) => task.status === "in_progress").length,
      done: baseFiltered.filter((task) => task.status === "done").length,
    }),
    [baseFiltered]
  )

  const visible = useMemo(
    () =>
      statusFilter.length === 0
        ? baseFiltered
        : baseFiltered.filter((task) => statusFilter.includes(task.status)),
    [baseFiltered, statusFilter]
  )

  const grouped = useMemo(() => {
    const byStatus: Record<TaskStatus, Map<string, TaskCategoryGroup>> = {
      pending: new Map(),
      in_progress: new Map(),
      done: new Map(),
    }
    for (const task of visible) {
      const key = task.category_id ?? "__general__"
      const name = task.category_id
        ? categoryNameById.get(task.category_id) ?? dict.general
        : dict.general
      const statusGroups = byStatus[task.status]
      let group = statusGroups.get(key)
      if (!group) {
        group = { key, name, categoryId: task.category_id, tasks: [] }
        statusGroups.set(key, group)
      }
      group.tasks.push(task)
    }

    const result: Record<TaskStatus, TaskCategoryGroup[]> = {
      pending: [],
      in_progress: [],
      done: [],
    }
    for (const status of STATUS_ORDER) {
      const groups = Array.from(byStatus[status].values())
      for (const group of groups) group.tasks.sort(compareTasks)
      groups.sort((a, b) => {
        if (a.categoryId === null) return -1
        if (b.categoryId === null) return 1
        return a.name.localeCompare(b.name, "es")
      })
      result[status] = groups
    }
    return result
  }, [visible, categoryNameById, dict.general])

  const columns =
    statusFilter.length === 0
      ? STATUS_ORDER
      : STATUS_ORDER.filter((status) => statusFilter.includes(status))

  const toggleStatusFilter = (value: TaskStatus | "all") => {
    if (value === "all") {
      setStatusFilter([])
      return
    }
    setStatusFilter((current) =>
      current.includes(value)
        ? current.filter((status) => status !== value)
        : [...current, value]
    )
  }

  const toggleGroup = (key: string) => {
    setCollapsedGroups((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const togglePhaseCollapse = (status: TaskStatus) => {
    const keys = grouped[status].map((group) => `${status}:${group.key}`)
    if (keys.length === 0) return
    const allCollapsed = keys.every((key) => collapsedGroups.has(key))
    setCollapsedGroups((current) => {
      const next = new Set(current)
      if (allCollapsed) {
        for (const key of keys) next.delete(key)
      } else {
        for (const key of keys) next.add(key)
      }
      return next
    })
  }

  const priorityLabel: Record<TaskPriority, string> = {
    low: dict.priorityLow,
    medium: dict.priorityMedium,
    high: dict.priorityHigh,
  }

  const statusLabel: Record<TaskStatus, string> = {
    pending: dict.statusPending,
    in_progress: dict.statusInProgress,
    done: dict.statusDone,
  }

  const tabItems: { value: TaskStatus | "all"; label: string; count: number }[] = [
    { value: "all", label: dict.all, count: tabCounts.all },
    { value: "pending", label: dict.statusPending, count: tabCounts.pending },
    { value: "in_progress", label: dict.statusInProgress, count: tabCounts.in_progress },
    { value: "done", label: dict.statusDone, count: tabCounts.done },
  ]

  const kpis = [
    {
      label: dict.pending,
      value: stats.pending,
      icon: ListTodo,
      text: "text-indigo-600",
      tile: "bg-indigo-50 text-indigo-600",
      tooltip: "Tareas que todavía no has empezado",
    },
    {
      label: dict.inProgress,
      value: stats.inProgress,
      icon: Clock,
      text: "text-amber-600",
      tile: "bg-amber-50 text-amber-600",
      tooltip: "Tareas en las que ya estás trabajando",
    },
    {
      label: dict.done,
      value: stats.done,
      icon: CheckCircle2,
      text: "text-emerald-600",
      tile: "bg-emerald-50 text-emerald-600",
      tooltip: "Tareas que ya cumpliste",
    },
    {
      label: dict.overdue,
      value: stats.overdue,
      icon: AlertTriangle,
      text: "text-rose-600",
      tile: "bg-rose-50 text-rose-600",
      tooltip: "Tareas abiertas con la fecha límite vencida",
    },
  ]

  const renderTaskCard = (task: Task) => {
    const priorityStyle = priorityStyles[task.priority]
    const overdue = isOverdue(task)
    return (
      <article
        key={task.id}
        className={cn(
          "rounded-lg border p-2.5 shadow-sm transition-colors",
          overdue
            ? "border-rose-200 bg-rose-50/50"
            : "border-slate-100 bg-slate-50 hover:border-slate-200"
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className={cn("size-1.5 rounded-full shrink-0", priorityStyle.dot)} />
              <h4 className="text-xs font-semibold text-slate-800 truncate">
                {task.title}
              </h4>
            </div>
            {task.description && (
              <p className="mt-0.5 text-[10px] text-slate-500 line-clamp-2 whitespace-pre-line">
                {task.description}
              </p>
            )}
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            <Tooltip content={dict.edit} side="top">
              <button
                type="button"
                onClick={() => openEdit(task)}
                className="text-slate-400 hover:text-indigo-600 transition-colors p-0.5"
              >
                <Pencil className="size-3" />
              </button>
            </Tooltip>
            <Tooltip content={dict.delete} side="top">
              <button
                type="button"
                onClick={() => setDeleteTarget(task)}
                className="text-slate-400 hover:text-rose-600 transition-colors p-0.5"
              >
                <Trash2 className="size-3" />
              </button>
            </Tooltip>
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
            <span
              className={cn(
                "text-[9px] font-medium px-1.5 py-0.5 rounded border",
                priorityStyle.badge
              )}
            >
              {priorityLabel[task.priority]}
            </span>
            {task.due_date && (
              <span
                className={cn(
                  "text-[9px] flex items-center gap-0.5",
                  overdue ? "text-rose-600 font-medium" : "text-slate-400"
                )}
              >
                <Calendar className="size-2.5" />
                {formatDueDate(task.due_date)}
              </span>
            )}
            {overdue && (
              <span className="text-[9px] font-medium text-rose-600">
                · {dict.overdue}
              </span>
            )}
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            {task.status === "pending" && (
              <Tooltip content={dict.markInProgress} side="top">
                <button
                  type="button"
                  onClick={() => handleStatusChange(task, "in_progress")}
                  className="text-slate-400 hover:text-amber-600 transition-colors p-0.5"
                >
                  <Play className="size-3" />
                </button>
              </Tooltip>
            )}
            {task.status !== "done" && (
              <Tooltip content={dict.markDone} side="top">
                <button
                  type="button"
                  onClick={() => handleStatusChange(task, "done")}
                  className="text-slate-400 hover:text-emerald-600 transition-colors p-0.5"
                >
                  <CheckCircle2 className="size-3" />
                </button>
              </Tooltip>
            )}
            {task.status !== "pending" && (
              <Tooltip content={dict.markPending} side="top">
                <button
                  type="button"
                  onClick={() => handleStatusChange(task, "pending")}
                  className="text-slate-400 hover:text-indigo-600 transition-colors p-0.5"
                >
                  <RotateCcw className="size-3" />
                </button>
              </Tooltip>
            )}
          </div>
        </div>
      </article>
    )
  }

  if (!loaded) return <p className="text-muted-foreground">{t.common.loading}</p>

  return (
    <div>
      {(error || loadError) && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 mb-4">
          {error || loadError}
        </div>
      )}
      {success && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700 mb-4">
          {success}
        </div>
      )}

      <Dialog
        key={editing?.id ?? "new"}
        open={open}
        onOpenChange={(value) => {
          if (!value) setEditing(null)
          setOpen(value)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? dict.editTitle : dict.newTitle}</DialogTitle>
            <p className="text-xs text-slate-500 mt-1">Organiza lo que tienes por hacer.</p>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="bg-slate-50 rounded-lg p-4 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="taskTitle" className="text-sm font-medium text-slate-700">
                  {dict.titleLabel}
                </Label>
                <Input
                  id="taskTitle"
                  placeholder={dict.titlePlaceholder}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  maxLength={200}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="taskDescription" className="text-sm font-medium text-slate-700">
                  {dict.description}
                </Label>
                <Textarea
                  id="taskDescription"
                  placeholder={dict.descriptionPlaceholder}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  maxLength={500}
                  rows={3}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="taskCategory" className="text-sm font-medium text-slate-700">
                  {dict.category}
                </Label>
                <select
                  id="taskCategory"
                  value={categoryId}
                  onChange={(event) => setCategoryId(event.target.value)}
                  className="flex h-9 w-full rounded-lg border border-input bg-white px-3 py-1.5 text-sm shadow-xs transition-colors appearance-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 outline-none"
                >
                  <option value="">{dict.general}</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="taskPriority" className="text-sm font-medium text-slate-700">
                    {dict.priority}
                  </Label>
                  <select
                    id="taskPriority"
                    value={priority}
                    onChange={(event) => setPriority(event.target.value as TaskPriority)}
                    className="flex h-9 w-full rounded-lg border border-input bg-white px-3 py-1.5 text-sm shadow-xs transition-colors appearance-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 outline-none"
                  >
                    <option value="low">{dict.priorityLow}</option>
                    <option value="medium">{dict.priorityMedium}</option>
                    <option value="high">{dict.priorityHigh}</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="taskDueDate" className="text-sm font-medium text-slate-700">
                    {dict.dueDate}
                  </Label>
                  <Input
                    id="taskDueDate"
                    type="date"
                    value={dueDate}
                    onChange={(event) => setDueDate(event.target.value)}
                  />
                </div>
              </div>
            </div>
            {formError && <p className="text-xs text-red-600">{formError}</p>}
            <div className="flex justify-end gap-2">
              <DialogClose render={<Button variant="outline" type="button">{t.common.cancel}</Button>} />
              <Button type="submit" disabled={submitting}>{editing ? dict.saveChanges : dict.save}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteTarget} onOpenChange={(value) => { if (!value) setDeleteTarget(null) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{dict.deleteTitle}</DialogTitle>
            <p className="text-xs text-slate-500 mt-1">Esta acción no se puede deshacer.</p>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-rose-50 rounded-lg p-4 text-sm text-rose-700">
              <p>{dict.deleteConfirm}</p>
              {deleteTarget && (
                <p className="mt-1 text-xs text-rose-500 truncate">{deleteTarget.title}</p>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <DialogClose render={<Button variant="outline" type="button">{t.common.cancel}</Button>} />
              <Button variant="destructive" onClick={handleDelete}>{t.common.delete}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <div className="grid gap-2 md:grid-cols-4 mb-3">
        {kpis.map((kpi) => {
          const Icon = kpi.icon
          return (
            <Tooltip key={kpi.label} content={kpi.tooltip} className="h-full">
              <div className="bg-white rounded-xl p-3 border border-slate-100 shadow-sm flex flex-col justify-between h-full">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-[10px] font-medium text-slate-500 mb-0.5">{kpi.label}</p>
                    <h3 className={cn("text-lg font-bold tabular-nums", kpi.text)}>{kpi.value}</h3>
                  </div>
                  <div className={cn("p-1.5 rounded-lg", kpi.tile)}>
                    <Icon className="size-3.5" />
                  </div>
                </div>
              </div>
            </Tooltip>
          )
        })}
      </div>

      <div className="flex flex-col gap-2 mb-3 md:flex-row md:items-center">
        <div className="relative flex-1 max-w-xs">
          <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder={dict.searchPlaceholder}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white"
          />
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            className="h-9 w-full sm:w-48 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          >
            <option value="all">{dict.allCategories}</option>
            <option value="general">{dict.general}</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          <select
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value as TaskPriority | "all")}
            className="h-9 w-full sm:w-48 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          >
            <option value="all">{dict.allPriorities}</option>
            <option value="high">{dict.priorityHigh}</option>
            <option value="medium">{dict.priorityMedium}</option>
            <option value="low">{dict.priorityLow}</option>
          </select>
          <TaskCategoryManager
            onCategoryDeleted={(id) => {
              if (categoryFilter === id) setCategoryFilter("all")
            }}
          />
        </div>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap mb-3">
        {tabItems.map((tab) => {
          const active =
            tab.value === "all"
              ? statusFilter.length === 0
              : statusFilter.includes(tab.value)
          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => toggleStatusFilter(tab.value)}
              className={cn(
                "flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                active
                  ? "bg-indigo-600 border-indigo-600 text-white shadow-sm shadow-indigo-200"
                  : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
              )}
            >
              {tab.label}
              <span
                className={cn(
                  "rounded px-1 py-0.5 text-[9px] font-bold tabular-nums",
                  active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                )}
              >
                {tab.count}
              </span>
            </button>
          )
        })}
      </div>

      {tasks.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-10 text-center">
          <ListTodo className="size-8 text-slate-300 mx-auto mb-2" />
          <p className="text-xs text-slate-500">{dict.empty}</p>
          <Button
            onClick={openNew}
            className="mt-3 bg-indigo-600 hover:bg-indigo-700 text-white"
          >
            <Plus className="size-4" />
            {dict.newTask}
          </Button>
        </div>
      ) : (
        <div
          className={cn(
            "grid gap-3 items-start",
            columns.length === 3
              ? "md:grid-cols-3"
              : columns.length === 2
                ? "md:grid-cols-2"
                : "grid-cols-1"
          )}
        >
          {columns.map((status) => {
            const StatusIcon = statusIcons[status]
            const style = statusStyles[status]
            const groups = grouped[status]
            const itemCount = groups.reduce((sum, group) => sum + group.tasks.length, 0)
            const groupKeys = groups.map((group) => `${status}:${group.key}`)
            const phaseCollapsed =
              groupKeys.length > 0 && groupKeys.every((key) => collapsedGroups.has(key))
            return (
              <section
                key={status}
                className="bg-white rounded-xl border border-slate-100 shadow-sm flex flex-col"
              >
                <div className="flex items-center gap-2 px-3 py-2.5 border-b border-slate-100">
                  <div className={cn("p-1 rounded-md", style.tile)}>
                    <StatusIcon className="size-3" />
                  </div>
                  <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                    {statusLabel[status]}
                  </span>
                  <span className={cn("size-1.5 rounded-full ml-0.5", style.dot)} />
                  <div className="ml-auto flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => togglePhaseCollapse(status)}
                      disabled={groups.length === 0}
                      className={cn(
                        "flex items-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[9px] font-medium text-slate-500 transition-colors whitespace-nowrap",
                        groups.length === 0
                          ? "opacity-40 cursor-not-allowed"
                          : "hover:bg-slate-50 hover:text-slate-700"
                      )}
                    >
                      {phaseCollapsed ? (
                        <ChevronDown className="size-2.5" />
                      ) : (
                        <ChevronRight className="size-2.5" />
                      )}
                      {phaseCollapsed ? dict.expandAll : dict.collapseAll}
                    </button>
                    <span className="text-[10px] text-slate-400 tabular-nums">
                      {itemCount}
                    </span>
                  </div>
                </div>
                <div className="p-2 space-y-2 min-h-[120px]">
                  {itemCount === 0 && (
                    <p className="text-[10px] text-slate-400 text-center py-6">{dict.emptyColumn}</p>
                  )}
                  {groups.map((group) => {
                    const groupKey = `${status}:${group.key}`
                    const collapsed = collapsedGroups.has(groupKey)
                    return (
                      <div key={group.key} className="space-y-2">
                        <button
                          type="button"
                          onClick={() => toggleGroup(groupKey)}
                          className="flex w-full items-center gap-1.5 rounded-md px-1 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500 hover:bg-slate-50 hover:text-slate-700 transition-colors"
                        >
                          {collapsed ? (
                            <ChevronRight className="size-3 shrink-0" />
                          ) : (
                            <ChevronDown className="size-3 shrink-0" />
                          )}
                          <Tag className="size-3 shrink-0 text-slate-400" />
                          <span className="truncate">{group.name}</span>
                          <span className="ml-auto text-[9px] font-normal normal-case text-slate-400 tabular-nums">
                            {group.tasks.length}
                          </span>
                        </button>
                        {!collapsed && group.tasks.map((task) => renderTaskCard(task))}
                      </div>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
