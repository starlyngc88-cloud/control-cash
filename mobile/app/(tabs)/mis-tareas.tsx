import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useLocalSearchParams } from "expo-router"
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Flag,
  ListTodo,
  Pencil,
  Plus,
  Search,
  Tag,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react-native"
import { useLanguage } from "@/i18n"
import { useRealtimeSubscription } from "@/hooks/useRealtimeSubscription"
import DatePickerModal from "@/components/DatePickerModal"
import { toLocalDateString, todayString } from "@/utils/format"
import {
  createTask,
  createTaskCategory,
  deleteTask,
  deleteTaskCategory,
  getTaskCategories,
  getTasks,
  setTaskStatus,
  updateTask,
  updateTaskCategory,
  type TaskDraft,
} from "@/services/api"
import type { Task, TaskCategory, TaskPriority, TaskStatus } from "@/types/database"

const STATUS_ORDER: TaskStatus[] = ["pending", "in_progress", "done"]
const PRIORITY_ORDER: TaskPriority[] = ["high", "medium", "low"]

const priorityStyles: Record<TaskPriority, { chip: string; text: string }> = {
  high: { chip: "bg-rose-50 border border-rose-200", text: "text-rose-600" },
  medium: { chip: "bg-amber-50 border border-amber-200", text: "text-amber-600" },
  low: { chip: "bg-slate-100 border border-slate-200", text: "text-slate-500" },
}

function compareTasks(a: Task, b: Task): number {
  const aDue = a.due_date ?? "9999-12-31"
  const bDue = b.due_date ?? "9999-12-31"
  if (aDue !== bDue) return aDue < bDue ? -1 : 1
  return PRIORITY_ORDER.indexOf(a.priority) - PRIORITY_ORDER.indexOf(b.priority)
}

function formatDueDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number)
  if (!year || !month || !day) return value
  return new Date(year, month - 1, day).toLocaleDateString("es-CO", {
    day: "2-digit",
    month: "short",
  })
}

function groupKey(status: TaskStatus, categoryId: string): string {
  return `${status}:${categoryId}`
}

function FilterSelect({
  icon: Icon,
  label,
  value,
  options,
  onChange,
  footerAction,
}: {
  icon: LucideIcon
  label: string
  value: string
  options: { value: string; label: string }[]
  onChange: (value: string) => void
  footerAction?: { label: string; onPress: () => void }
}) {
  const insets = useSafeAreaInsets()
  const [visible, setVisible] = useState(false)
  const active = value !== "all"
  const selected = options.find((option) => option.value === value)

  return (
    <View>
      <TouchableOpacity
        onPress={() => setVisible(true)}
        activeOpacity={0.7}
        style={{
          flex: 1,
          minHeight: 54,
          borderRadius: 12,
          backgroundColor: active ? "#eef2ff" : "white",
          borderWidth: 1,
          borderColor: active ? "#c7d2fe" : "#e2e8f0",
          paddingHorizontal: 10,
          paddingVertical: 8,
          justifyContent: "center",
          gap: 4,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Icon size={12} color={active ? "#4f46e5" : "#94a3b8"} />
          <Text
            style={{ fontSize: 9, fontWeight: "700", color: active ? "#4f46e5" : "#94a3b8", textTransform: "uppercase", letterSpacing: 0.3 }}
            numberOfLines={1}
          >
            {label}
          </Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Text
            style={{ flex: 1, fontSize: 12, fontWeight: "600", color: active ? "#4338ca" : "#475569" }}
            numberOfLines={1}
          >
            {selected ? selected.label : label}
          </Text>
          <ChevronDown size={13} color={active ? "#4f46e5" : "#94a3b8"} />
        </View>
      </TouchableOpacity>

      <Modal visible={visible} animationType="slide" transparent>
        <Pressable onPress={() => setVisible(false)} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)" }}>
          <Pressable
            onPress={() => {}}
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              backgroundColor: "white",
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              paddingTop: 12,
              paddingBottom: insets.bottom + 24,
              paddingHorizontal: 24,
            }}
          >
            <View style={{ width: 36, height: 4, backgroundColor: "#e2e8f0", borderRadius: 2, alignSelf: "center", marginBottom: 16 }} />
            <Text style={{ fontSize: 12, fontWeight: "600", color: "#94a3b8", letterSpacing: 1, marginBottom: 6, textTransform: "uppercase" }}>{label}</Text>
            <ScrollView style={{ maxHeight: 340 }} showsVerticalScrollIndicator={false}>
              {options.map((option) => {
                const isSelected = option.value === value
                return (
                  <TouchableOpacity
                    key={option.value}
                    onPress={() => {
                      onChange(option.value)
                      setVisible(false)
                    }}
                    style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: "#f1f5f9" }}
                  >
                    <View style={{ width: 20, height: 20, borderRadius: 6, backgroundColor: isSelected ? "#4f46e5" : "white", borderWidth: isSelected ? 0 : 1, borderColor: isSelected ? "#4f46e5" : "#cbd5e1", alignItems: "center", justifyContent: "center" }}>
                      {isSelected ? <Check size={12} color="white" /> : null}
                    </View>
                    <Text style={{ fontSize: 13, color: isSelected ? "#1e293b" : "#475569", fontWeight: isSelected ? "600" : "400", flex: 1 }} numberOfLines={1}>
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                )
              })}
            </ScrollView>
            {footerAction ? (
              <TouchableOpacity
                onPress={() => {
                  setVisible(false)
                  footerAction.onPress()
                }}
                style={{ backgroundColor: "#4f46e5", paddingVertical: 13, borderRadius: 12, alignItems: "center", marginTop: 14 }}
              >
                <Text style={{ fontSize: 13, fontWeight: "700", color: "white" }}>{footerAction.label}</Text>
              </TouchableOpacity>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  )
}

export default function MisTareasScreen() {
  const insets = useSafeAreaInsets()
  const { dictionary } = useLanguage()
  const dict = dictionary.misTareas
  const { accion, t: accionNonce } = useLocalSearchParams<{ accion?: string; t?: string }>()
  const handledActionRef = useRef<string | null>(null)

  const [tasks, setTasks] = useState<Task[]>([])
  const [categories, setCategories] = useState<TaskCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<TaskStatus | "all">("all")
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | "all">("all")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set())

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Task | null>(null)
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [priority, setPriority] = useState<TaskPriority>("medium")
  const [categoryId, setCategoryId] = useState("")
  const [dueDate, setDueDate] = useState("")
  const [datePickerOpen, setDatePickerOpen] = useState(false)
  const parsedDueDate = useMemo(() => new Date((dueDate || todayString()) + "T12:00:00"), [dueDate])

  const [catModalOpen, setCatModalOpen] = useState(false)
  const [catName, setCatName] = useState("")
  const [editingCat, setEditingCat] = useState<TaskCategory | null>(null)

  const load = useCallback(async () => {
    try {
      setLoadError(null)
      const [taskRows, categoryRows] = await Promise.all([getTasks(), getTaskCategories()])
      setTasks(taskRows)
      setCategories(categoryRows)
    } catch (error) {
      console.error("[KellyCash][Mobile][MisTareas] load failed", error)
      setLoadError("No se pudieron cargar las tareas. Revisa la sesión y la configuración de Supabase.")
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    void (async () => {
      await load()
    })()
  }, [load])

  useRealtimeSubscription("tasks", () => load(), () => load(), () => load())
  useRealtimeSubscription("task_categories", () => load(), () => load(), () => load())

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return tasks.filter((task) => {
      if (statusFilter !== "all" && task.status !== statusFilter) return false
      if (priorityFilter !== "all" && task.priority !== priorityFilter) return false
      if (categoryFilter !== "all") {
        const matches = categoryFilter === "__none__" ? task.category_id === null : task.category_id === categoryFilter
        if (!matches) return false
      }
      if (!query) return true
      return task.title.toLowerCase().includes(query) || (task.description ?? "").toLowerCase().includes(query)
    })
  }, [tasks, search, statusFilter, priorityFilter, categoryFilter])

  const phaseGroups = useMemo(() => {
    return STATUS_ORDER.map((status) => {
      const statusTasks = filtered.filter((task) => task.status === status)
      const grouped = new Map<string, Task[]>()
      for (const task of statusTasks) {
        const key = task.category_id ?? "__none__"
        if (!grouped.has(key)) grouped.set(key, [])
        grouped.get(key)!.push(task)
      }
      const groups = Array.from(grouped.entries())
        .map(([key, list]) => ({
          categoryId: key,
          name:
            key === "__none__"
              ? dict.sinCategoria
              : categories.find((cat) => cat.id === key)?.name ?? "—",
          tasks: [...list].sort(compareTasks),
        }))
        .sort((a, b) => a.name.localeCompare(b.name))
      return { status, total: statusTasks.length, groups }
    }).filter((phase) => phase.total > 0)
  }, [filtered, categories, dict.sinCategoria])

  const pendingCount = tasks.filter((task) => task.status !== "done").length

  const categoryName = (id: string) => categories.find((cat) => cat.id === id)?.name ?? "—"

  const statusLabel = (status: TaskStatus) =>
    status === "pending" ? dict.pending : status === "in_progress" ? dict.inProgress : dict.done

  const priorityLabel = (value: TaskPriority) =>
    value === "high" ? dict.high : value === "medium" ? dict.medium : dict.low

  const statusIcon = (status: TaskStatus, size = 16) => {
    if (status === "done") return <CheckCircle2 size={size} color="#059669" />
    if (status === "in_progress") return <Clock size={size} color="#d97706" />
    return <ListTodo size={size} color="#4f46e5" />
  }

  const isOverdue = (task: Task) =>
    task.status !== "done" && task.due_date !== null && task.due_date < todayString()

  const isPhaseCollapsed = (status: TaskStatus) => {
    const phase = phaseGroups.find((item) => item.status === status)
    if (!phase || phase.groups.length === 0) return false
    return phase.groups.every((group) => collapsedGroups.has(groupKey(status, group.categoryId)))
  }

  const togglePhase = (status: TaskStatus) => {
    const phase = phaseGroups.find((item) => item.status === status)
    if (!phase) return
    const collapse = !isPhaseCollapsed(status)
    setCollapsedGroups((prev) => {
      const next = new Set(prev)
      for (const group of phase.groups) {
        const key = groupKey(status, group.categoryId)
        if (collapse) next.add(key)
        else next.delete(key)
      }
      return next
    })
  }

  const toggleGroup = (status: TaskStatus, catId: string) => {
    const key = groupKey(status, catId)
    setCollapsedGroups((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const openNew = () => {
    setEditing(null)
    setTitle("")
    setDescription("")
    setPriority("medium")
    setCategoryId("")
    setDueDate("")
    setModalOpen(true)
  }

  useEffect(() => {
    if (!accion) return
    const key = `${accion}:${accionNonce ?? ""}`
    if (handledActionRef.current === key) return
    handledActionRef.current = key
    if (accion === "nuevo") openNew()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accion, accionNonce])

  const openEdit = (task: Task) => {
    setEditing(task)
    setTitle(task.title)
    setDescription(task.description ?? "")
    setPriority(task.priority)
    setCategoryId(task.category_id ?? "")
    setDueDate(task.due_date ?? "")
    setModalOpen(true)
  }

  const handleSubmit = async () => {
    if (!title.trim()) {
      Alert.alert(dictionary.common.error, dict.titulo)
      return
    }
    const draft: TaskDraft = {
      title: title.trim(),
      description: description.trim(),
      priority,
      categoryId: categoryId || null,
      dueDate: dueDate || null,
    }
    setSubmitting(true)
    try {
      if (editing) {
        const updated = await updateTask(editing.id, draft)
        setTasks((prev) => prev.map((task) => (task.id === updated.id ? { ...task, ...updated } : task)))
      } else {
        const created = await createTask(draft)
        setTasks((prev) => [created, ...prev])
      }
      setModalOpen(false)
    } catch {
      Alert.alert(dictionary.common.error, "No se pudo guardar la tarea.")
    } finally {
      setSubmitting(false)
    }
  }

  const handleStatus = async (task: Task) => {
    const next: TaskStatus =
      task.status === "pending" ? "in_progress" : task.status === "in_progress" ? "done" : "pending"
    try {
      const updated = await setTaskStatus(task.id, next)
      setTasks((prev) => prev.map((item) => (item.id === task.id ? { ...item, ...updated } : item)))
    } catch {
      Alert.alert(dictionary.common.error, "No se pudo actualizar el estado.")
    }
  }

  const handleDelete = (task: Task) => {
    Alert.alert(dict.deleteConfirm, task.title, [
      { text: dictionary.common.cancel, style: "cancel" },
      {
        text: dictionary.common.delete,
        style: "destructive",
        onPress: async () => {
          try {
            await deleteTask(task.id)
            setTasks((prev) => prev.filter((item) => item.id !== task.id))
          } catch {
            Alert.alert(dictionary.common.error, "No se pudo eliminar la tarea.")
          }
        },
      },
    ])
  }

  const openCatManager = () => {
    setEditingCat(null)
    setCatName("")
    setCatModalOpen(true)
  }

  const handleCategorySubmit = async () => {
    if (!catName.trim()) return
    setSubmitting(true)
    try {
      if (editingCat) {
        const updated = await updateTaskCategory(editingCat.id, { name: catName.trim() })
        setCategories((prev) => prev.map((cat) => (cat.id === updated.id ? updated : cat)))
      } else {
        const created = await createTaskCategory({ name: catName.trim() })
        setCategories((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)))
      }
      setCatName("")
      setEditingCat(null)
    } catch {
      Alert.alert(dictionary.common.error, "No se pudo guardar la categoría.")
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteCategory = (cat: TaskCategory) => {
    Alert.alert(dict.deleteCategoryConfirm, cat.name, [
      { text: dictionary.common.cancel, style: "cancel" },
      {
        text: dictionary.common.delete,
        style: "destructive",
        onPress: async () => {
          try {
            await deleteTaskCategory(cat.id)
            setCategories((prev) => prev.filter((item) => item.id !== cat.id))
            setTasks((prev) =>
              prev.map((task) => (task.category_id === cat.id ? { ...task, category_id: null } : task))
            )
            setCategoryFilter((prev) => (prev === cat.id ? "all" : prev))
            setCategoryId((prev) => (prev === cat.id ? "" : prev))
            setEditingCat((prev) => (prev?.id === cat.id ? null : prev))
          } catch (error) {
            Alert.alert(
              dictionary.common.error,
              error instanceof Error ? error.message : dict.categoryHasTasks
            )
          }
        },
      },
    ])
  }

  const renderTask = (task: Task) => {
    const done = task.status === "done"
    const overdue = isOverdue(task)
    const style = priorityStyles[task.priority]
    return (
      <View
        key={task.id}
        className="bg-white rounded-xl border border-slate-100 px-3 py-2.5 mb-1.5 flex-row items-start"
      >
        <TouchableOpacity onPress={() => handleStatus(task)} className="mr-2.5 mt-0.5">
          {done ? (
            <CheckCircle2 size={20} color="#059669" />
          ) : task.status === "in_progress" ? (
            <Clock size={20} color="#d97706" />
          ) : (
            <View className="size-5 rounded-full border-2 border-slate-300" />
          )}
        </TouchableOpacity>
        <View className="flex-1 min-w-0">
          <Text className={`text-xs font-semibold ${done ? "text-slate-400 line-through" : "text-slate-800"}`}>
            {task.title}
          </Text>
          {task.description ? (
            <Text className="text-[10px] text-slate-500 mt-0.5" numberOfLines={2}>
              {task.description}
            </Text>
          ) : null}
          <View className="flex-row items-center gap-2 mt-1.5 flex-wrap">
            <View className={`px-1.5 py-0.5 rounded ${style.chip}`}>
              <Text className={`text-[9px] font-semibold ${style.text}`}>{priorityLabel(task.priority)}</Text>
            </View>
            {task.due_date ? (
              <View className="flex-row items-center gap-1">
                <Calendar size={10} color={overdue ? "#e11d48" : "#94a3b8"} />
                <Text className={`text-[9px] ${overdue ? "text-rose-600 font-semibold" : "text-slate-400"}`}>
                  {formatDueDate(task.due_date)}
                  {overdue ? ` · ${dict.overdue}` : ""}
                </Text>
              </View>
            ) : null}
            {task.category_id ? (
              <View className="flex-row items-center gap-1">
                <Tag size={9} color="#6366f1" />
                <Text className="text-[9px] text-indigo-500">{categoryName(task.category_id)}</Text>
              </View>
            ) : null}
          </View>
        </View>
        <View className="flex-row items-center gap-1 ml-1">
          <TouchableOpacity onPress={() => openEdit(task)} className="p-1">
            <Pencil size={13} color="#94a3b8" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => handleDelete(task)} className="p-1">
            <Trash2 size={13} color="#e11d48" />
          </TouchableOpacity>
        </View>
      </View>
    )
  }

  if (loading) {
    return (
      <View className="flex-1 bg-[#f8fafc] items-center justify-center" style={{ paddingTop: insets.top }}>
        <ActivityIndicator color="#4f46e5" />
      </View>
    )
  }

  return (
    <View className="flex-1 bg-[#f8fafc]" style={{ paddingTop: insets.top + 12 }}>
      <View className="flex-row items-center justify-between px-4 mb-2">
        <View>
          <Text className="text-lg font-bold text-slate-800">{dict.title}</Text>
          <Text className="text-[10px] text-slate-400">
            {pendingCount} {dict.pending.toLowerCase()}
          </Text>
        </View>
        <TouchableOpacity
          onPress={openNew}
          className="bg-indigo-600 px-4 py-2 rounded-xl flex-row items-center gap-1.5"
        >
          <Plus size={14} color="white" />
          <Text className="text-xs font-semibold text-white">Nueva</Text>
        </TouchableOpacity>
      </View>

      <View className="px-4 mb-2">
        <View className="flex-row items-center h-10 px-3 rounded-xl border border-slate-200 bg-white">
          <Search size={14} color="#94a3b8" />
          <TextInput
            className="flex-1 ml-2 text-sm text-slate-800"
            placeholder={dict.searchPlaceholder}
            placeholderTextColor="#94a3b8"
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch("")}>
              <X size={14} color="#94a3b8" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <View className="flex-row items-stretch gap-2 px-4 mb-3">
        <FilterSelect
          icon={ListTodo}
          label={dict.estado}
          value={statusFilter}
          options={[
            { value: "all", label: dict.all },
            ...STATUS_ORDER.map((s) => ({ value: s, label: statusLabel(s) })),
          ]}
          onChange={(v) => setStatusFilter(v as TaskStatus | "all")}
        />

        <FilterSelect
          icon={Flag}
          label={dict.prioridad}
          value={priorityFilter}
          options={[
            { value: "all", label: dict.all },
            ...PRIORITY_ORDER.map((p) => ({ value: p, label: priorityLabel(p) })),
          ]}
          onChange={(v) => setPriorityFilter(v as TaskPriority | "all")}
        />

        <FilterSelect
          icon={Tag}
          label={dict.categoria}
          value={categoryFilter}
          options={[
            { value: "all", label: dict.all },
            { value: "__none__", label: dict.sinCategoria },
            ...categories.map((c) => ({ value: c.id, label: c.name })),
          ]}
          onChange={setCategoryFilter}
          footerAction={{ label: dict.categories, onPress: openCatManager }}
        />
      </View>

      {loadError ? (
        <View className="mx-4 mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2">
          <Text className="text-[11px] text-rose-700">{loadError}</Text>
        </View>
      ) : null}

      <ScrollView
        className="flex-1 px-4"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true)
              void load()
            }}
            tintColor="#4f46e5"
          />
        }
      >
        {phaseGroups.length === 0 ? (
          <View className="items-center py-12">
            <ListTodo size={32} color="#cbd5e1" />
            <Text className="text-xs text-slate-500 mt-2">{dict.empty}</Text>
          </View>
        ) : (
          phaseGroups.map((phase) => (
            <View key={phase.status} className="mb-4">
              <View className="flex-row items-center justify-between px-1 mb-2">
                <View className="flex-row items-center gap-2">
                  {statusIcon(phase.status)}
                  <Text className="text-sm font-bold text-slate-800">{statusLabel(phase.status)}</Text>
                  <Text className="text-[10px] text-slate-400">({phase.total})</Text>
                </View>
                {phase.groups.length > 0 && (
                  <TouchableOpacity onPress={() => togglePhase(phase.status)}>
                    <Text className="text-[10px] text-indigo-600 font-medium">
                      {isPhaseCollapsed(phase.status) ? dict.expandAll : dict.collapseAll}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {phase.groups.map((group) => {
                const collapsed = collapsedGroups.has(groupKey(phase.status, group.categoryId))
                return (
                  <View key={group.categoryId} className="mb-2">
                    <TouchableOpacity
                      onPress={() => toggleGroup(phase.status, group.categoryId)}
                      className="flex-row items-center px-3 py-2 bg-slate-100 rounded-lg mb-1"
                    >
                      {collapsed ? (
                        <ChevronRight size={14} color="#64748b" />
                      ) : (
                        <ChevronDown size={14} color="#64748b" />
                      )}
                      <View className="ml-1.5">
                        <Tag size={12} color="#64748b" />
                      </View>
                      <Text className="text-xs font-semibold text-slate-600 ml-1.5 flex-1" numberOfLines={1}>
                        {group.name}
                      </Text>
                      <Text className="text-[10px] text-slate-400">{group.tasks.length}</Text>
                    </TouchableOpacity>
                    {!collapsed && group.tasks.map(renderTask)}
                  </View>
                )
              })}
            </View>
          ))
        )}
        <View style={{ height: insets.bottom + 24 }} />
      </ScrollView>

      <Modal visible={modalOpen} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          className="flex-1 justify-end"
        >
          <View
            className="bg-white rounded-t-2xl p-5 border-t border-slate-200"
            style={{ paddingBottom: insets.bottom + 20, maxHeight: "90%" }}
          >
            <View className="flex-row items-center justify-between mb-4">
              <Text className="text-base font-semibold text-slate-800">
                {editing ? dict.editTitle : dict.newTitle}
              </Text>
              <TouchableOpacity onPress={() => setModalOpen(false)}>
                <X size={20} color="#94a3b8" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View className="mb-3">
                <Text className="text-xs font-medium text-slate-600 mb-1">{dict.titulo}</Text>
                <TextInput
                  className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800"
                  placeholder={dict.tituloPlaceholder}
                  placeholderTextColor="#94a3b8"
                  value={title}
                  onChangeText={setTitle}
                />
              </View>

              <View className="mb-3">
                <Text className="text-xs font-medium text-slate-600 mb-1">{dict.descripcion}</Text>
                <TextInput
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-800"
                  placeholder={dict.descripcionPlaceholder}
                  placeholderTextColor="#94a3b8"
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  textAlignVertical="top"
                  style={{ minHeight: 72 }}
                />
              </View>

              <View className="mb-3">
                <Text className="text-xs font-medium text-slate-600 mb-1">{dict.prioridad}</Text>
                <View className="flex-row gap-1.5">
                  {PRIORITY_ORDER.map((key) => (
                    <TouchableOpacity
                      key={key}
                      onPress={() => setPriority(key)}
                      className={`px-3 py-1.5 rounded-xl border ${
                        priority === key ? "bg-indigo-600 border-indigo-600" : "bg-white border-slate-200"
                      }`}
                    >
                      <Text
                        className={`text-xs ${priority === key ? "text-white" : "text-slate-600"}`}
                      >
                        {priorityLabel(key)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View className="mb-3">
                <View className="flex-row items-center justify-between mb-1">
                  <Text className="text-xs font-medium text-slate-600">{dict.categoria}</Text>
                  <TouchableOpacity onPress={openCatManager}>
                    <Text className="text-[10px] text-indigo-600 font-medium">{dict.newCategory}</Text>
                  </TouchableOpacity>
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerClassName="gap-1.5 items-center"
                  style={{ flexGrow: 0, flexShrink: 0 }}
                >
                  <TouchableOpacity
                    onPress={() => setCategoryId("")}
                    className={`px-3 py-1.5 rounded-xl border ${
                      !categoryId ? "bg-indigo-600 border-indigo-600" : "bg-white border-slate-200"
                    }`}
                  >
                    <Text className={`text-xs ${!categoryId ? "text-white" : "text-slate-500"}`}>
                      {dict.sinCategoria}
                    </Text>
                  </TouchableOpacity>
                  {categories.map((cat) => (
                    <TouchableOpacity
                      key={cat.id}
                      onPress={() => setCategoryId(cat.id)}
                      className={`px-3 py-1.5 rounded-xl border ${
                        categoryId === cat.id ? "bg-indigo-600 border-indigo-600" : "bg-white border-slate-200"
                      }`}
                    >
                      <Text className={`text-xs ${categoryId === cat.id ? "text-white" : "text-slate-600"}`}>
                        {cat.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              <View className="mb-4">
                <Text className="text-xs font-medium text-slate-600 mb-1">{dict.fechaLimite}</Text>
                <View className="flex-row items-center gap-1.5">
                  <TouchableOpacity
                    onPress={() => setDatePickerOpen(true)}
                    className="flex-1 h-10 px-3 rounded-xl border border-slate-200 bg-white flex-row items-center"
                  >
                    <Calendar size={14} color="#94a3b8" />
                    <Text className="ml-2 text-sm text-slate-800">
                      {dueDate ? formatDueDate(dueDate) : dict.sinFecha}
                    </Text>
                  </TouchableOpacity>
                  {dueDate ? (
                    <TouchableOpacity
                      onPress={() => setDueDate("")}
                      className="h-10 px-3 rounded-xl border border-slate-200 bg-white items-center justify-center"
                    >
                      <Text className="text-[10px] text-slate-500">{dict.sinFecha}</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
                <DatePickerModal
                  date={parsedDueDate}
                  onChange={(value) => setDueDate(toLocalDateString(value))}
                  visible={datePickerOpen}
                  onClose={() => setDatePickerOpen(false)}
                />
              </View>
            </ScrollView>

            <TouchableOpacity
              onPress={handleSubmit}
              disabled={submitting}
              className="h-11 rounded-xl bg-indigo-600 items-center justify-center"
            >
              {submitting ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text className="text-sm font-semibold text-white">
                  {editing ? dict.guardarCambios : dict.guardar}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={catModalOpen} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          className="flex-1 justify-end"
        >
          <View
            className="bg-white rounded-t-2xl p-5 border-t border-slate-200"
            style={{ paddingBottom: insets.bottom + 20, maxHeight: "80%" }}
          >
            <View className="flex-row items-center justify-between mb-4">
              <Text className="text-base font-semibold text-slate-800">{dict.categories}</Text>
              <TouchableOpacity
                onPress={() => {
                  setCatModalOpen(false)
                  setCatName("")
                  setEditingCat(null)
                }}
              >
                <X size={20} color="#94a3b8" />
              </TouchableOpacity>
            </View>

            <View className="flex-row items-center gap-2 mb-3">
              <TextInput
                className="flex-1 h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800"
                placeholder={dict.categoryNamePlaceholder}
                placeholderTextColor="#94a3b8"
                value={catName}
                onChangeText={setCatName}
              />
              <TouchableOpacity
                onPress={handleCategorySubmit}
                disabled={submitting}
                className="h-10 px-4 rounded-xl bg-indigo-600 items-center justify-center"
              >
                {submitting ? (
                  <ActivityIndicator color="white" size="small" />
                ) : (
                  <Text className="text-xs font-semibold text-white">
                    {editingCat ? dict.guardar : dict.newCategory}
                  </Text>
                )}
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {categories.length === 0 ? (
                <Text className="text-xs text-slate-400 py-4 text-center">{dict.noCategories}</Text>
              ) : (
                categories.map((cat) => (
                  <View
                    key={cat.id}
                    className="flex-row items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-100 mb-1"
                  >
                    <Text className="text-xs font-medium text-slate-700 flex-1 mr-2" numberOfLines={1}>
                      {cat.name}
                    </Text>
                    <View className="flex-row items-center gap-1">
                      <TouchableOpacity
                        onPress={() => {
                          setEditingCat(cat)
                          setCatName(cat.name)
                        }}
                        className="p-1"
                      >
                        <Pencil size={13} color="#94a3b8" />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleDeleteCategory(cat)} className="p-1">
                        <Trash2 size={13} color="#e11d48" />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  )
}
