"use client"

import { useCallback, useEffect, useState } from "react"
import { useAuth } from "@/components/auth/AuthProvider"
import { supabase } from "@/lib/supabase"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Building2, Users, UserPlus, KeyRound, Trash2, Loader2, Plus, ShieldCheck, Mail, Pencil, Check, X,
} from "lucide-react"
import type { Workspace, UserProfile, WorkspaceMember } from "@/types"

type AdminResult = { ok?: boolean; error?: string }

type Feedback = {
  ok: (message: string) => void
  fail: (error: unknown) => void
  refresh: () => Promise<void>
}

const KIND_LABELS: Record<string, string> = {
  family: "Familia",
  business: "Negocio",
  personal: "Personal",
}

async function adminAction(payload: Record<string, unknown>): Promise<void> {
  const { data: { session } } = await supabase.auth.getSession()
  const res = await fetch("/api/admin", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session?.access_token ?? ""}`,
    },
    body: JSON.stringify(payload),
  })
  const json = (await res.json().catch(() => ({}))) as AdminResult
  if (!res.ok) throw new Error(json.error || "No se pudo completar la acción.")
}

export default function FamiliasPage() {
  const { isRoot } = useAuth()
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [profiles, setProfiles] = useState<UserProfile[]>([])
  const [members, setMembers] = useState<WorkspaceMember[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")

  const load = useCallback(async () => {
    setError("")
    const [ws, pr, mb] = await Promise.all([
      supabase.from("workspaces").select("*").order("name"),
      supabase.from("user_profiles").select("*").order("email"),
      supabase.from("workspace_members").select("*").order("created_at"),
    ])
    if (ws.error || pr.error || mb.error) {
      setError(ws.error?.message || pr.error?.message || mb.error?.message || "Error al cargar los datos.")
    } else {
      setWorkspaces((ws.data ?? []) as Workspace[])
      setProfiles((pr.data ?? []) as UserProfile[])
      setMembers((mb.data ?? []) as WorkspaceMember[])
    }
    setLoading(false)
  }, [])

  useEffect(() => { void (async () => { await load() })() }, [load])

  const fb: Feedback = {
    ok: (msg) => { setMessage(msg); setError("") },
    fail: (err) => { setError(err instanceof Error ? err.message : "Ocurrió un error"); setMessage("") },
    refresh: async () => { await load() },
  }

  if (!isRoot) {
    return (
      <div className="max-w-2xl mx-auto py-8 px-6">
        <div className="rounded-xl border bg-background p-6 text-sm text-muted-foreground">
          Solo el usuario root puede administrar familias y usuarios.
        </div>
      </div>
    )
  }

  if (loading) return <p className="text-sm text-muted-foreground p-6">Cargando...</p>

  return (
    <div className="max-w-3xl mx-auto py-8 px-6 space-y-5">
      {message && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">{message}</div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      <CreateWorkspaceForm fb={fb} />
      <CreateUserForm workspaces={workspaces} fb={fb} />

      <section className="space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <Building2 className="size-4 text-indigo-500" />
          Familias y miembros
        </h3>
        {workspaces.length === 0 && (
          <p className="text-sm text-muted-foreground">Todavía no hay familias.</p>
        )}
        {workspaces.map((w) => (
          <WorkspaceCard
            key={w.id}
            workspace={w}
            members={members.filter((m) => m.workspace_id === w.id && m.status === "active")}
            profiles={profiles}
            fb={fb}
          />
        ))}
      </section>

      <section className="space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <Users className="size-4 text-blue-500" />
          Usuarios
        </h3>
        {profiles.map((p) => (
          <UserRow key={p.user_id} profile={p} workspaces={workspaces} fb={fb} />
        ))}
      </section>
    </div>
  )
}

function CreateWorkspaceForm({ fb }: { fb: Feedback }) {
  const [name, setName] = useState("")
  const [kind, setKind] = useState("family")
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setBusy(true)
    try {
      await adminAction({ action: "create_workspace", name, kind })
      setName("")
      setKind("family")
      fb.ok("Familia creada.")
      await fb.refresh()
    } catch (err) {
      fb.fail(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="rounded-xl border bg-background p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Plus className="size-4 text-indigo-500" />
        <h3 className="text-sm font-semibold">Nueva familia / grupo</h3>
      </div>
      <div className="flex flex-col sm:flex-row gap-2">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nombre (ej. Familia Pérez)"
          className="flex-1"
        />
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value)}
          className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
        >
          <option value="family">Familia</option>
          <option value="business">Negocio</option>
          <option value="personal">Personal</option>
        </select>
        <Button type="submit" disabled={busy} className="shrink-0">
          {busy && <Loader2 className="size-4 mr-2 animate-spin" />}
          Crear
        </Button>
      </div>
    </form>
  )
}

function CreateUserForm({ workspaces, fb }: { workspaces: Workspace[]; fb: Feedback }) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [workspaceId, setWorkspaceId] = useState("")
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim() || !password.trim()) return
    setBusy(true)
    try {
      await adminAction({
        action: "create_user",
        email,
        password,
        workspace_id: workspaceId || null,
      })
      setEmail("")
      setPassword("")
      setWorkspaceId("")
      fb.ok("Usuario creado con contraseña temporal. Deberá cambiarla al entrar.")
      await fb.refresh()
    } catch (err) {
      fb.fail(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="rounded-xl border bg-background p-4 space-y-3">
      <div className="flex items-center gap-2">
        <UserPlus className="size-4 text-emerald-500" />
        <h3 className="text-sm font-semibold">Nuevo usuario</h3>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="newUserEmail">Correo</Label>
          <Input
            id="newUserEmail"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="correo@ejemplo.com"
            required
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="newUserPassword">Contraseña temporal</Label>
          <Input
            id="newUserPassword"
            type="text"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mínimo 6 caracteres"
            required
          />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="newUserWorkspace">Familia (opcional)</Label>
          <select
            id="newUserWorkspace"
            value={workspaceId}
            onChange={(e) => setWorkspaceId(e.target.value)}
            className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm"
          >
            <option value="">Sin familia por ahora</option>
            {workspaces.map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
        </div>
      </div>
      <Button type="submit" disabled={busy} className="w-full sm:w-auto">
        {busy && <Loader2 className="size-4 mr-2 animate-spin" />}
        Crear usuario
      </Button>
    </form>
  )
}

function WorkspaceCard({
  workspace, members, profiles, fb,
}: {
  workspace: Workspace
  members: WorkspaceMember[]
  profiles: UserProfile[]
  fb: Feedback
}) {
  const [addEmail, setAddEmail] = useState("")
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editName, setEditName] = useState(workspace.name)
  const [editKind, setEditKind] = useState(workspace.kind)

  const startEdit = () => {
    setEditName(workspace.name)
    setEditKind(workspace.kind)
    setEditing(true)
  }

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editName.trim()) return
    setBusy(true)
    try {
      await adminAction({
        action: "update_workspace",
        workspace_id: workspace.id,
        name: editName,
        kind: editKind,
      })
      setEditing(false)
      fb.ok("Espacio actualizado.")
      await fb.refresh()
    } catch (err) {
      fb.fail(err)
    } finally {
      setBusy(false)
    }
  }

  const deleteWorkspace = async () => {
    if (
      !window.confirm(
        `¿Eliminar "${workspace.name}" y TODOS sus datos asociados (personas, ingresos, gastos, presupuestos, ahorros, compromisos, tareas, etc.)? Esta acción no se puede deshacer.`
      )
    ) {
      return
    }
    setBusy(true)
    try {
      await adminAction({ action: "delete_workspace", workspace_id: workspace.id })
      fb.ok("Espacio eliminado.")
      await fb.refresh()
    } catch (err) {
      fb.fail(err)
    } finally {
      setBusy(false)
    }
  }

  const addMember = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!addEmail.trim()) return
    setBusy(true)
    try {
      await adminAction({ action: "add_member", workspace_id: workspace.id, email: addEmail })
      setAddEmail("")
      fb.ok("Miembro agregado.")
      await fb.refresh()
    } catch (err) {
      fb.fail(err)
    } finally {
      setBusy(false)
    }
  }

  const removeMember = async (m: WorkspaceMember) => {
    setBusy(true)
    try {
      await adminAction({ action: "remove_member", workspace_id: workspace.id, user_id: m.user_id })
      fb.ok("Miembro quitado.")
      await fb.refresh()
    } catch (err) {
      fb.fail(err)
    } finally {
      setBusy(false)
    }
  }

  const isRootUser = (userId: string) => profiles.find((p) => p.user_id === userId)?.is_root ?? false

  return (
    <div className="rounded-xl border bg-background p-4 space-y-3">
      {editing ? (
        <form onSubmit={saveEdit} className="flex flex-col sm:flex-row sm:items-center gap-2">
          <Input
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            placeholder="Nombre del espacio"
            className="h-8 text-sm min-w-0 flex-1"
            autoFocus
          />
          <select
            value={editKind}
            onChange={(e) => setEditKind(e.target.value as Workspace["kind"])}
            className="h-8 rounded-md border border-input bg-transparent px-2 text-sm"
          >
            <option value="family">Familia</option>
            <option value="business">Negocio</option>
            <option value="personal">Personal</option>
          </select>
          <div className="flex items-center gap-1 shrink-0">
            <Button type="submit" size="sm" disabled={busy} className="h-8">
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setEditing(false)}
              disabled={busy}
              className="h-8"
            >
              <X className="size-3.5" />
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate">{workspace.name}</p>
            <p className="text-[11px] text-muted-foreground">
              Tipo: {KIND_LABELS[workspace.kind] ?? workspace.kind} · {members.length} miembro(s)
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={startEdit}
              disabled={busy}
              title="Editar espacio"
              className="p-1.5 rounded hover:bg-slate-100 text-muted-foreground hover:text-indigo-600"
            >
              <Pencil className="size-4" />
            </button>
            <button
              type="button"
              onClick={deleteWorkspace}
              disabled={busy}
              title="Eliminar espacio"
              className="p-1.5 rounded hover:bg-red-50 text-muted-foreground hover:text-red-500"
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        {members.length === 0 && (
          <p className="text-xs text-muted-foreground">Sin miembros.</p>
        )}
        {members.map((m) => (
          <div key={m.id} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="size-1.5 rounded-full bg-green-500 shrink-0" />
              <span className="text-sm truncate">{m.email}</span>
              {isRootUser(m.user_id) && <ShieldCheck className="size-3.5 text-indigo-500 shrink-0" />}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[10px] uppercase tracking-wide text-muted-foreground">{m.role}</span>
              <button
                type="button"
                onClick={() => removeMember(m)}
                disabled={busy}
                title="Quitar de la familia"
                className="p-1 rounded hover:bg-red-50 text-muted-foreground hover:text-red-500"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={addMember} className="flex gap-1.5">
        <Input
          type="email"
          value={addEmail}
          onChange={(e) => setAddEmail(e.target.value)}
          placeholder="Agregar usuario existente por correo"
          className="min-w-0 flex-1 h-8 text-xs"
        />
        <Button type="submit" size="sm" disabled={busy} className="h-8 text-xs shrink-0">
          {busy ? <Loader2 className="size-3 animate-spin" /> : <Plus className="size-3" />}
        </Button>
      </form>
    </div>
  )
}

function UserRow({
  profile, workspaces, fb,
}: {
  profile: UserProfile
  workspaces: Workspace[]
  fb: Feedback
}) {
  const [busy, setBusy] = useState(false)
  const activeName = workspaces.find((w) => w.id === profile.active_workspace_id)?.name ?? "—"

  const resetPassword = async () => {
    const password = window.prompt(`Nueva contraseña temporal para ${profile.email}:`)
    if (!password) return
    if (password.length < 6) {
      fb.fail(new Error("La contraseña temporal debe tener al menos 6 caracteres."))
      return
    }
    setBusy(true)
    try {
      await adminAction({ action: "reset_password", user_id: profile.user_id, password })
      fb.ok("Contraseña temporal asignada. El usuario deberá cambiarla al entrar.")
    } catch (err) {
      fb.fail(err)
    } finally {
      setBusy(false)
    }
  }

  const deleteUser = async () => {
    if (!window.confirm(`¿Eliminar definitivamente a ${profile.email}? También se quitarán sus accesos.`)) return
    setBusy(true)
    try {
      await adminAction({ action: "delete_user", user_id: profile.user_id })
      fb.ok("Usuario eliminado.")
      await fb.refresh()
    } catch (err) {
      fb.fail(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border bg-background px-4 py-2.5">
      <div className="flex items-center gap-2 min-w-0">
        <Mail className="size-3.5 text-muted-foreground shrink-0" />
        <div className="min-w-0">
          <p className="text-sm truncate flex items-center gap-1.5">
            {profile.email}
            {profile.is_root && <ShieldCheck className="size-3.5 text-indigo-500" />}
          </p>
          <p className="text-[11px] text-muted-foreground">
            Espacio activo: {activeName}
            {profile.must_change_password && " · debe cambiar contraseña"}
          </p>
        </div>
      </div>
      {!profile.is_root && (
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={resetPassword}
            disabled={busy}
            title="Asignar contraseña temporal"
            className="p-1.5 rounded hover:bg-slate-100 text-muted-foreground hover:text-indigo-600"
          >
            <KeyRound className="size-4" />
          </button>
          <button
            type="button"
            onClick={deleteUser}
            disabled={busy}
            title="Eliminar usuario"
            className="p-1.5 rounded hover:bg-red-50 text-muted-foreground hover:text-red-500"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      )}
    </div>
  )
}
