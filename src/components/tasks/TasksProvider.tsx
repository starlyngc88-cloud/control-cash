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
  deleteTask as deleteTaskInDb,
  getTasks,
  hasAnyTasks,
  seedTasks,
  setTaskStatus as setTaskStatusInDb,
  updateTask as updateTaskInDb,
  type TaskDraft,
} from "@/lib/db"
import { friendlyError } from "@/lib/errors"
import type { Task, TaskStatus } from "@/types"

type TasksContextValue = {
  tasks: Task[]
  loaded: boolean
  loadError: string
  pendingCount: number
  createTask: (draft: TaskDraft) => Promise<void>
  updateTask: (id: string, draft: TaskDraft) => Promise<void>
  setTaskStatus: (id: string, status: TaskStatus) => Promise<void>
  deleteTask: (id: string) => Promise<void>
}

const TasksContext = createContext<TasksContextValue | null>(null)

export function TasksProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth()
  const userId = user?.id ?? null
  const [tasks, setTasks] = useState<Task[]>([])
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
        let rows = await getTasks()
        if (rows.length === 0 && !(await hasAnyTasks())) {
          if (!seedPromiseRef.current) {
            seedPromiseRef.current = seedTasks().finally(() => {
              seedPromiseRef.current = null
            })
          }
          await seedPromiseRef.current
          rows = await getTasks()
        }
        if (!cancelled) setTasks(rows)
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

  const pendingCount = useMemo(
    () => tasks.filter((task) => task.status === "pending").length,
    [tasks]
  )

  const value = useMemo(
    () => ({
      tasks,
      loaded,
      loadError,
      pendingCount,
      createTask,
      updateTask,
      setTaskStatus,
      deleteTask,
    }),
    [tasks, loaded, loadError, pendingCount, createTask, updateTask, setTaskStatus, deleteTask]
  )

  return <TasksContext.Provider value={value}>{children}</TasksContext.Provider>
}

export function useTasks() {
  const ctx = useContext(TasksContext)
  if (!ctx) throw new Error("useTasks must be used within a TasksProvider")
  return ctx
}
