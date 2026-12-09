"use client"

import { useState } from "react"
import { Building2, Check, ChevronsUpDown } from "lucide-react"
import { useAuth } from "@/components/auth/AuthProvider"

export function WorkspaceSelector() {
  const { workspaces, activeWorkspaceId, activeWorkspace, switchWorkspace } = useAuth()
  const [open, setOpen] = useState(false)
  const [switching, setSwitching] = useState(false)

  if (workspaces.length === 0) return null

  const handleSwitch = async (id: string) => {
    setOpen(false)
    if (id === activeWorkspaceId) return
    setSwitching(true)
    const err = await switchWorkspace(id)
    if (err) {
      setSwitching(false)
      return
    }
    window.location.reload()
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={switching}
        title="Cambiar espacio de trabajo"
        className="flex w-full items-center gap-1.5 rounded-lg bg-slate-800/60 px-2.5 py-1.5 text-left hover:bg-slate-800 transition-colors disabled:opacity-60"
      >
        <Building2 className="size-4 shrink-0 text-indigo-400" />
        <span className="min-w-0 flex-1 truncate text-xs font-medium text-white">
          {switching ? "Cambiando..." : activeWorkspace?.name ?? "Selecciona"}
        </span>
        <ChevronsUpDown className="size-3.5 shrink-0 text-slate-400" />
      </button>
      {open && (
        <div className="absolute bottom-full left-0 right-0 z-20 mb-1 rounded-lg border border-slate-700 bg-[#0f172a] shadow-xl py-1">
          {workspaces.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => handleSwitch(w.id)}
              className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
            >
              <span className="min-w-0 flex-1 truncate">{w.name}</span>
              {w.id === activeWorkspaceId && <Check className="size-3.5 shrink-0 text-indigo-400" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
