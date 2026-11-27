"use client"

import { useMemo, useState, type FormEvent } from "react"
import { Pencil, Tags, Trash2 } from "lucide-react"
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
import { useTasks } from "@/components/tasks/TasksProvider"
import { useLanguage } from "@/i18n/useLanguage"
import { friendlyError } from "@/lib/errors"
import { cn } from "@/lib/utils"
import type { TaskCategory } from "@/types"

export function TaskCategoryManager({
  onCategoryDeleted,
}: {
  onCategoryDeleted?: (id: string) => void
}) {
  const { t } = useLanguage()
  const dict = t.misTareas
  const { categories, tasks, createCategory, updateCategory, deleteCategory } = useTasks()

  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [editing, setEditing] = useState<TaskCategory | null>(null)
  const [deleting, setDeleting] = useState<TaskCategory | null>(null)
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)

  const counts = useMemo(() => {
    const byCategory = new Map<string, number>()
    let uncategorized = 0
    for (const task of tasks) {
      if (!task.category_id) {
        uncategorized += 1
        continue
      }
      byCategory.set(task.category_id, (byCategory.get(task.category_id) ?? 0) + 1)
    }
    return { byCategory, uncategorized }
  }, [tasks])

  const resetForm = () => {
    setName("")
    setEditing(null)
    setError("")
  }

  const handleOpenChange = (value: boolean) => {
    setOpen(value)
    if (!value) {
      resetForm()
      setDeleting(null)
    }
  }

  const startEdit = (category: TaskCategory) => {
    setEditing(category)
    setName(category.name)
    setError("")
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError("")
    const value = name.trim()
    if (!value) {
      setError(dict.categoryNameRequired)
      return
    }
    const normalized = value.toLowerCase()
    if (normalized === dict.general.toLowerCase()) {
      setError(dict.categoryReserved)
      return
    }
    if (
      categories.some(
        (category) =>
          category.id !== editing?.id &&
          category.name.trim().toLowerCase() === normalized
      )
    ) {
      setError(dict.categoryDuplicate)
      return
    }
    setSubmitting(true)
    try {
      if (editing) {
        await updateCategory(editing.id, value)
      } else {
        await createCategory(value)
      }
      resetForm()
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleting) return
    setSubmitting(true)
    setError("")
    try {
      await deleteCategory(deleting.id)
      onCategoryDeleted?.(deleting.id)
      setDeleting(null)
    } catch (err) {
      setError(friendlyError(err))
      setDeleting(null)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-600 hover:bg-slate-50 transition-colors flex items-center gap-1.5 shrink-0"
      >
        <Tags className="size-4" />
        {dict.manageCategories}
      </button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? dict.editCategory : dict.manageCategories}</DialogTitle>
            <p className="text-xs text-slate-500 mt-1">{dict.categoriesHint}</p>
          </DialogHeader>
          <div className="space-y-4">
            <form onSubmit={handleSubmit} className="space-y-1.5">
              <Label htmlFor="taskCategoryName" className="text-sm font-medium text-slate-700">
                {dict.categoryName}
              </Label>
              <div className="flex gap-2">
                <Input
                  id="taskCategoryName"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={dict.categoryNamePlaceholder}
                  maxLength={80}
                  required
                />
                <Button type="submit" disabled={submitting}>
                  {editing ? dict.saveChanges : dict.addCategory}
                </Button>
              </div>
              {editing && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs text-slate-500 hover:text-slate-700 underline underline-offset-2"
                >
                  {t.common.cancel}
                </button>
              )}
            </form>

            {error && <p className="text-xs text-red-600">{error}</p>}

            <div className="rounded-lg border border-slate-200 overflow-hidden">
              <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 border-b border-slate-100">
                <span className="size-1.5 rounded-full bg-slate-400" />
                <span className="text-xs font-semibold text-slate-700">{dict.general}</span>
                <span className="ml-auto text-[10px] text-slate-400 tabular-nums">
                  {counts.uncategorized}
                </span>
              </div>
              {categories.length === 0 ? (
                <p className="px-3 py-4 text-xs text-slate-400 text-center">
                  {dict.noCategories}
                </p>
              ) : (
                categories.map((category) => {
                  const count = counts.byCategory.get(category.id) ?? 0
                  return (
                    <div
                      key={category.id}
                      className="flex items-center gap-2 px-3 py-2 bg-white border-b border-slate-100 last:border-b-0"
                    >
                      <span className="size-1.5 rounded-full bg-indigo-400 shrink-0" />
                      <span className="text-xs font-medium text-slate-700 truncate">
                        {category.name}
                      </span>
                      <span className="ml-auto text-[10px] text-slate-400 tabular-nums">
                        {count}
                      </span>
                      <button
                        type="button"
                        onClick={() => startEdit(category)}
                        title={dict.edit}
                        className="text-slate-400 hover:text-indigo-600 transition-colors p-0.5"
                      >
                        <Pencil className="size-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (count > 0) {
                            setError(dict.categoryHasTasks)
                            return
                          }
                          setError("")
                          setDeleting(category)
                        }}
                        title={count > 0 ? dict.categoryHasTasks : dict.delete}
                        className={cn(
                          "text-slate-400 transition-colors p-0.5",
                          count > 0 ? "opacity-40" : "hover:text-rose-600"
                        )}
                      >
                        <Trash2 className="size-3" />
                      </button>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!deleting}
        onOpenChange={(value) => {
          if (!value) setDeleting(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{dict.deleteCategoryTitle}</DialogTitle>
            <p className="text-xs text-slate-500 mt-1">Esta acción no se puede deshacer.</p>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-rose-50 rounded-lg p-4 text-sm text-rose-700">
              <p>{dict.deleteCategoryConfirm}</p>
              {deleting && (
                <p className="mt-1 text-xs text-rose-500 truncate">{deleting.name}</p>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <DialogClose render={<Button variant="outline" type="button">{t.common.cancel}</Button>} />
              <Button variant="destructive" onClick={confirmDelete} disabled={submitting}>
                {t.common.delete}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
