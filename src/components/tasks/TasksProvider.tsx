"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { useAuth } from "@/components/auth/AuthProvider"
import {
  createTask as createTaskInDb,
  createTaskCategory as createTaskCategoryInDb,
  deleteTask as deleteTaskInDb,
  deleteTaskCategory as deleteTaskCategoryInDb,
  getTaskCategories,
  getTasks,
  hasAnyTasks,
  seedTasks,
  setTaskStatus as setTaskStatusInDb,
  updateTask as updateTaskInDb,
  updateTaskCategory as updateTaskCategoryInDb,
  type TaskDraft,
} from "@/lib/db"
import { friendlyError } from "@/lib/errors"
import type { Task, TaskCategory, TaskStatus } from "@/types"

type TasksContextValue = {
  tasks: Task[]
  categories: TaskCategory[]
  loaded: boolean
  loadError: string
  pendingCount: number
  createTask: (draft: TaskDraft) => Promise<void>
  updateTask: (id: string, draft: TaskDraft) => Promise<void>
  setTaskStatus: (id: string, status: TaskStatus) => Promise<void>
  deleteTask: (id: string) => Promise<void>
  createCategory: (name: string) => Promise<void>
  updateCategory: (id: string, name: string) => Promise<void>
  deleteCategory: (id: string) => Promise<void>
}

const TasksContext = createContext<TasksContextValue | null>(null)

export function TasksProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth()
  const userId = user?.id ?? null
  const [tasks, setTasks] = useState<Task[]>([])
  const [categories, setCategories] = useState<TaskCategory[]>([])
  const [loaded, setLoaded] = useState(false)
  const [loadError, setLoadError] = useState("")
  const seedPromiseRef = useRef<Promise<void> | null>(null)

  useEffect(() => {
    if (authLoading) return

    let cancelled = false

    if (!userId) {
      queueMicrotask(() => {
        if (cancelled) return
        setTasks([])
        setCategories([])
        setLoaded(true)
      })
      return () => {
        cancelled = true
      }
    }

    const load = async () => {
      setLoaded(false)
      setLoadError("")

      try {
        const [initialRows, categoryRows] = await Promise.all([
          getTasks(),
          getTaskCategories(),
        ])
        let rows = initialRows
        if (rows.length === 0 && !(await hasAnyTasks())) {
          if (!seedPromiseRef.current) {
            seedPromiseRef.current = seedTasks().finally(() => {
              seedPromiseRef.current = null
            })
          }
          await seedPromiseRef.current
          rows = await getTasks()
        }
        if (!cancelled) {
          setTasks(rows)
          setCategories(categoryRows)
        }
      } catch (err) {
        if (!cancelled) setLoadError(friendlyError(err))
      } finally {
        if (!cancelled) setLoaded(true)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [authLoading, userId])

  const createTask = useCallback(async (draft: TaskDraft) => {
    const created = await createTaskInDb(draft)
    setTasks((current) => [created, ...current])
  }, [])

  const updateTask = useCallback(async (id: string, draft: TaskDraft) => {
    const updated = await updateTaskInDb(id, draft)
    setTasks((current) => current.map((task) => (task.id === id ? updated : task)))
  }, [])

  const setTaskStatus = useCallback(async (id: string, status: TaskStatus) => {
    const updated = await setTaskStatusInDb(id, status)
    setTasks((current) => current.map((task) => (task.id === id ? updated : task)))
  }, [])

  const deleteTask = useCallback(async (id: string) => {
    await deleteTaskInDb(id)
    setTasks((current) => current.filter((task) => task.id !== id))
  }, [])

  const createCategory = useCallback(async (name: string) => {
    const created = await createTaskCategoryInDb({ name })
    setCategories((current) =>
      [...current, created].sort((a, b) => a.name.localeCompare(b.name))
    )
  }, [])

  const updateCategory = useCallback(async (id: string, name: string) => {
    const updated = await updateTaskCategoryInDb(id, { name })
    setCategories((current) =>
      current
        .map((category) => (category.id === id ? updated : category))
        .sort((a, b) => a.name.localeCompare(b.name))
    )
  }, [])

  const deleteCategory = useCallback(async (id: string) => {
    await deleteTaskCategoryInDb(id)
    setCategories((current) => current.filter((category) => category.id !== id))
  }, [])

  const pendingCount = useMemo(
    () => tasks.filter((task) => task.status === "pending").length,
    [tasks]
  )

  const value = useMemo(
    () => ({
      tasks,
      categories,
      loaded,
      loadError,
      pendingCount,
      createTask,
      updateTask,
      setTaskStatus,
      deleteTask,
      createCategory,
      updateCategory,
      deleteCategory,
    }),
    [
      tasks,
      categories,
      loaded,
      loadError,
      pendingCount,
      createTask,
      updateTask,
      setTaskStatus,
      deleteTask,
      createCategory,
      updateCategory,
      deleteCategory,
    ]
  )

  return <TasksContext.Provider value={value}>{children}</TasksContext.Provider>
}

export function useTasks() {
  const ctx = useContext(TasksContext)
  if (!ctx) throw new Error("useTasks must be used within a TasksProvider")
  return ctx
}
