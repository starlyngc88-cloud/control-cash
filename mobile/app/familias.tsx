import { useCallback, useEffect, useState } from "react"
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useRouter } from "expo-router"
import { useAuth } from "@/providers/AuthProvider"
import { adminAction, getAdminOverview } from "@/services/admin"
import { Building2, KeyRound, Mail, Pencil, Plus, ShieldCheck, Trash2, UserPlus, Users, X } from "lucide-react-native"
import type { UserProfile, Workspace, WorkspaceKind, WorkspaceMember } from "@/types/database"

type Feedback = {
  ok: (message: string) => void
  fail: (error: unknown) => void
  refresh: () => Promise<void>
}

const KIND_LABELS: Record<WorkspaceKind, string> = {
  family: "Familia",
  business: "Negocio",
  personal: "Personal",
}

const KINDS: WorkspaceKind[] = ["family", "business", "personal"]

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Ocurrió un error."
}

export default function FamiliasScreen() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const { isRoot, refreshWorkspace } = useAuth()
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [profiles, setProfiles] = useState<UserProfile[]>([])
  const [members, setMembers] = useState<WorkspaceMember[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")

  const load = useCallback(async () => {
    try {
      const data = await getAdminOverview()
      setWorkspaces(data.workspaces)
      setProfiles(data.profiles)
      setMembers(data.members)
    } catch (err) {
      setError(errorMessage(err))
    }
  }, [])

  useEffect(() => {
    if (!isRoot) return
    void (async () => {
      await load()
      setLoading(false)
    })()
  }, [isRoot, load])

  const refresh = useCallback(async () => {
    await Promise.all([load(), refreshWorkspace()])
  }, [load, refreshWorkspace])

  const fb: Feedback = {
    ok: (msg) => {
      setMessage(msg)
      setError("")
    },
    fail: (err) => {
      setError(errorMessage(err))
      setMessage("")
    },
    refresh,
  }

  const onRefresh = async () => {
    setRefreshing(true)
    await refresh()
    setRefreshing(false)
  }

  if (!isRoot) {
    return (
      <View className="flex-1 bg-[#f8fafc]" style={{ paddingTop: insets.top + 12 }}>
        <View className="flex-row items-center gap-2 px-4 mb-4">
          <TouchableOpacity onPress={() => router.back()}><X size={18} color="#64748b" /></TouchableOpacity>
          <Text className="text-lg font-bold text-slate-800">Familias</Text>
        </View>
        <View className="mx-4 rounded-xl border border-slate-100 bg-white p-5">
          <Text className="text-xs text-slate-500">Solo el usuario root puede administrar familias y usuarios.</Text>
        </View>
      </View>
    )
  }

  if (loading) {
    return (
      <View className="flex-1 bg-background items-center justify-center" style={{ paddingTop: insets.top }}>
        <ActivityIndicator size="large" color="#4f46e5" />
      </View>
    )
  }

  return (
    <View className="flex-1 bg-[#f8fafc]" style={{ paddingTop: insets.top + 12 }}>
      <View className="flex-row items-center gap-2 px-4 mb-3">
        <TouchableOpacity onPress={() => router.back()}><X size={18} color="#64748b" /></TouchableOpacity>
        <Text className="text-lg font-bold text-slate-800">Familias</Text>
      </View>

      <ScrollView
        className="flex-1 px-4"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#4f46e5" />}
      >
        {message ? (
          <View className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 mb-3">
            <Text className="text-xs text-green-700">{message}</Text>
          </View>
        ) : null}
        {error ? (
          <View className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 mb-3">
            <Text className="text-xs text-red-700">{error}</Text>
          </View>
        ) : null}

        <CreateWorkspaceForm fb={fb} />
        <CreateUserForm workspaces={workspaces} fb={fb} />

        <View className="flex-row items-center gap-2 mb-2 mt-1">
          <Building2 size={15} color="#4f46e5" />
          <Text className="text-sm font-semibold text-slate-700">Familias y miembros</Text>
        </View>
        {workspaces.length === 0 ? (
          <View className="rounded-xl border border-slate-100 bg-white p-4 mb-3">
            <Text className="text-xs text-slate-400">Todavía no hay familias.</Text>
          </View>
        ) : (
          workspaces.map((workspace) => (
            <WorkspaceCard
              key={workspace.id}
              workspace={workspace}
              members={members.filter((m) => m.workspace_id === workspace.id && m.status === "active")}
              profiles={profiles}
              fb={fb}
            />
          ))
        )}

        <View className="flex-row items-center gap-2 mb-2 mt-1">
          <Users size={15} color="#2563eb" />
          <Text className="text-sm font-semibold text-slate-700">Usuarios</Text>
        </View>
        {profiles.map((profile) => (
          <UserRow key={profile.user_id} profile={profile} workspaces={workspaces} fb={fb} />
        ))}

        <View className="h-10" />
      </ScrollView>
    </View>
  )
}

function CreateWorkspaceForm({ fb }: { fb: Feedback }) {
  const [name, setName] = useState("")
  const [kind, setKind] = useState<WorkspaceKind>("family")
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (!name.trim()) {
      fb.fail(new Error("El nombre de la familia es obligatorio."))
      return
    }
    setBusy(true)
    try {
      await adminAction({ action: "create_workspace", name: name.trim(), kind })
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
    <View className="rounded-xl border border-slate-100 bg-white p-4 mb-3 shadow-sm">
      <View className="flex-row items-center gap-2 mb-3">
        <Plus size={15} color="#4f46e5" />
        <Text className="text-sm font-semibold text-slate-800">Nueva familia / grupo</Text>
      </View>
      <TextInput
        className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 mb-3"
        placeholder="Nombre (ej. Familia Pérez)"
        placeholderTextColor="#94a3b8"
        value={name}
        onChangeText={setName}
      />
      <View className="flex-row flex-wrap gap-2 mb-3">
        {KINDS.map((item) => {
          const active = item === kind
          return (
            <TouchableOpacity
              key={item}
              onPress={() => setKind(item)}
              className={`px-3 py-1.5 rounded-lg border ${active ? "bg-indigo-600 border-indigo-600" : "bg-slate-50 border-slate-200"}`}
            >
              <Text className={`text-xs font-medium ${active ? "text-white" : "text-slate-600"}`}>{KIND_LABELS[item]}</Text>
            </TouchableOpacity>
          )
        })}
      </View>
      <TouchableOpacity
        onPress={submit}
        disabled={busy}
        className="h-10 rounded-xl bg-indigo-600 items-center justify-center flex-row gap-2"
      >
        {busy ? <ActivityIndicator color="white" /> : <Text className="text-sm font-semibold text-white">Crear</Text>}
      </TouchableOpacity>
    </View>
  )
}

function CreateUserForm({ workspaces, fb }: { workspaces: Workspace[]; fb: Feedback }) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [workspaceId, setWorkspaceId] = useState("")
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (!email.trim() || !password.trim()) {
      fb.fail(new Error("Correo y contraseña temporal son obligatorios."))
      return
    }
    setBusy(true)
    try {
      await adminAction({
        action: "create_user",
        email: email.trim(),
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
    <View className="rounded-xl border border-slate-100 bg-white p-4 mb-3 shadow-sm">
      <View className="flex-row items-center gap-2 mb-3">
        <UserPlus size={15} color="#10b981" />
        <Text className="text-sm font-semibold text-slate-800">Nuevo usuario</Text>
      </View>
      <Text className="text-[10px] font-medium text-slate-500 mb-1">Correo</Text>
      <TextInput
        className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 mb-3"
        placeholder="correo@ejemplo.com"
        placeholderTextColor="#94a3b8"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
      />
      <Text className="text-[10px] font-medium text-slate-500 mb-1">Contraseña temporal</Text>
      <TextInput
        className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 mb-3"
        placeholder="Mínimo 6 caracteres"
        placeholderTextColor="#94a3b8"
        value={password}
        onChangeText={setPassword}
        autoCapitalize="none"
      />
      <Text className="text-[10px] font-medium text-slate-500 mb-1">Familia (opcional)</Text>
      <View className="flex-row flex-wrap gap-2 mb-3">
        <TouchableOpacity
          onPress={() => setWorkspaceId("")}
          className={`px-3 py-1.5 rounded-lg border ${workspaceId === "" ? "bg-indigo-600 border-indigo-600" : "bg-slate-50 border-slate-200"}`}
        >
          <Text className={`text-xs font-medium ${workspaceId === "" ? "text-white" : "text-slate-600"}`}>Sin familia</Text>
        </TouchableOpacity>
        {workspaces.map((ws) => {
          const active = ws.id === workspaceId
          return (
            <TouchableOpacity
              key={ws.id}
              onPress={() => setWorkspaceId(ws.id)}
              className={`px-3 py-1.5 rounded-lg border ${active ? "bg-indigo-600 border-indigo-600" : "bg-slate-50 border-slate-200"}`}
            >
              <Text className={`text-xs font-medium ${active ? "text-white" : "text-slate-600"}`} numberOfLines={1}>{ws.name}</Text>
            </TouchableOpacity>
          )
        })}
      </View>
      <TouchableOpacity
        onPress={submit}
        disabled={busy}
        className="h-10 rounded-xl bg-indigo-600 items-center justify-center flex-row gap-2"
      >
        {busy ? <ActivityIndicator color="white" /> : <Text className="text-sm font-semibold text-white">Crear usuario</Text>}
      </TouchableOpacity>
    </View>
  )
}

function WorkspaceCard({
  workspace,
  members,
  profiles,
  fb,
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
  const [editKind, setEditKind] = useState<WorkspaceKind>(workspace.kind)

  const startEdit = () => {
    setEditName(workspace.name)
    setEditKind(workspace.kind)
    setEditing(true)
  }

  const saveEdit = async () => {
    if (!editName.trim()) {
      fb.fail(new Error("El nombre del espacio es obligatorio."))
      return
    }
    setBusy(true)
    try {
      await adminAction({
        action: "update_workspace",
        workspace_id: workspace.id,
        name: editName.trim(),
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

  const deleteWorkspace = () => {
    Alert.alert(
      `Eliminar "${workspace.name}"`,
      "Se eliminarán TODOS sus datos asociados (personas, ingresos, gastos, presupuestos, ahorros, compromisos, tareas, etc.). Esta acción no se puede deshacer.",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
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
          },
        },
      ]
    )
  }

  const addMember = async () => {
    if (!addEmail.trim()) return
    setBusy(true)
    try {
      await adminAction({ action: "add_member", workspace_id: workspace.id, email: addEmail.trim() })
      setAddEmail("")
      fb.ok("Miembro agregado.")
      await fb.refresh()
    } catch (err) {
      fb.fail(err)
    } finally {
      setBusy(false)
    }
  }

  const removeMember = (member: WorkspaceMember) => {
    Alert.alert(
      "Quitar miembro",
      `¿Quitar a ${member.email} de "${workspace.name}"?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Quitar",
          style: "destructive",
          onPress: async () => {
            setBusy(true)
            try {
              await adminAction({ action: "remove_member", workspace_id: workspace.id, user_id: member.user_id })
              fb.ok("Miembro quitado.")
              await fb.refresh()
            } catch (err) {
              fb.fail(err)
            } finally {
              setBusy(false)
            }
          },
        },
      ]
    )
  }

  const isRootUser = (userId: string) => profiles.find((p) => p.user_id === userId)?.is_root ?? false

  return (
    <View className="rounded-xl border border-slate-100 bg-white p-4 mb-3 shadow-sm">
      {editing ? (
        <View className="mb-3">
          <TextInput
            className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 mb-2"
            placeholder="Nombre del espacio"
            placeholderTextColor="#94a3b8"
            value={editName}
            onChangeText={setEditName}
          />
          <View className="flex-row flex-wrap gap-2 mb-2">
            {KINDS.map((item) => {
              const active = item === editKind
              return (
                <TouchableOpacity
                  key={item}
                  onPress={() => setEditKind(item)}
                  className={`px-3 py-1.5 rounded-lg border ${active ? "bg-indigo-600 border-indigo-600" : "bg-slate-50 border-slate-200"}`}
                >
                  <Text className={`text-xs font-medium ${active ? "text-white" : "text-slate-600"}`}>{KIND_LABELS[item]}</Text>
                </TouchableOpacity>
              )
            })}
          </View>
          <View className="flex-row gap-2">
            <TouchableOpacity
              onPress={saveEdit}
              disabled={busy}
              className="flex-1 h-9 rounded-lg bg-indigo-600 items-center justify-center"
            >
              {busy ? <ActivityIndicator color="white" /> : <Text className="text-xs font-semibold text-white">Guardar</Text>}
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setEditing(false)}
              disabled={busy}
              className="flex-1 h-9 rounded-lg border border-slate-200 bg-slate-50 items-center justify-center"
            >
              <Text className="text-xs font-semibold text-slate-600">Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View className="flex-row items-center justify-between gap-2 mb-3">
          <View className="flex-1 min-w-0">
            <Text className="text-sm font-semibold text-slate-800" numberOfLines={1}>{workspace.name}</Text>
            <Text className="text-[10px] text-slate-400">
              Tipo: {KIND_LABELS[workspace.kind] ?? workspace.kind} · {members.length} miembro(s)
            </Text>
          </View>
          <View className="flex-row items-center gap-1">
            <TouchableOpacity onPress={startEdit} disabled={busy} className="p-1.5">
              <Pencil size={14} color="#64748b" />
            </TouchableOpacity>
            <TouchableOpacity onPress={deleteWorkspace} disabled={busy} className="p-1.5">
              <Trash2 size={14} color="#e11d48" />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {members.length === 0 ? (
        <Text className="text-xs text-slate-400 mb-2">Sin miembros.</Text>
      ) : (
        members.map((member) => (
          <View
            key={member.id}
            className="flex-row items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 mb-1.5"
          >
            <View className="flex-row items-center gap-2 flex-1 min-w-0">
              <View className="size-1.5 rounded-full bg-green-500" />
              <Text className="flex-1 text-xs text-slate-700" numberOfLines={1}>{member.email}</Text>
              {isRootUser(member.user_id) ? <ShieldCheck size={13} color="#4f46e5" /> : null}
            </View>
            <View className="flex-row items-center gap-2">
              <Text className="text-[9px] uppercase text-slate-400">{member.role}</Text>
              <TouchableOpacity onPress={() => removeMember(member)} disabled={busy} className="p-1">
                <Trash2 size={12} color="#e11d48" />
              </TouchableOpacity>
            </View>
          </View>
        ))
      )}

      <View className="flex-row gap-2 mt-1">
        <TextInput
          className="flex-1 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-800"
          placeholder="Agregar usuario existente por correo"
          placeholderTextColor="#94a3b8"
          value={addEmail}
          onChangeText={setAddEmail}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <TouchableOpacity
          onPress={addMember}
          disabled={busy}
          className="h-9 w-9 rounded-lg bg-indigo-600 items-center justify-center"
        >
          {busy ? <ActivityIndicator color="white" size="small" /> : <Plus size={14} color="white" />}
        </TouchableOpacity>
      </View>
    </View>
  )
}

function UserRow({
  profile,
  workspaces,
  fb,
}: {
  profile: UserProfile
  workspaces: Workspace[]
  fb: Feedback
}) {
  const [busy, setBusy] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [newPassword, setNewPassword] = useState("")
  const activeName = workspaces.find((w) => w.id === profile.active_workspace_id)?.name ?? "—"

  const resetPassword = async () => {
    if (newPassword.trim().length < 6) {
      fb.fail(new Error("La contraseña temporal debe tener al menos 6 caracteres."))
      return
    }
    setBusy(true)
    try {
      await adminAction({ action: "reset_password", user_id: profile.user_id, password: newPassword.trim() })
      setResetOpen(false)
      setNewPassword("")
      fb.ok("Contraseña temporal asignada. El usuario deberá cambiarla al entrar.")
      await fb.refresh()
    } catch (err) {
      fb.fail(err)
    } finally {
      setBusy(false)
    }
  }

  const deleteUser = () => {
    Alert.alert(
      "Eliminar usuario",
      `¿Eliminar definitivamente a ${profile.email}? También se quitarán sus accesos.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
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
          },
        },
      ]
    )
  }

  return (
    <View className="flex-row items-center justify-between gap-2 rounded-xl border border-slate-100 bg-white px-4 py-3 mb-2 shadow-sm">
      <View className="flex-row items-center gap-2 flex-1 min-w-0">
        <Mail size={14} color="#64748b" />
        <View className="flex-1 min-w-0">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-xs font-medium text-slate-800 flex-shrink" numberOfLines={1}>{profile.email}</Text>
            {profile.is_root ? <ShieldCheck size={13} color="#4f46e5" /> : null}
          </View>
          <Text className="text-[10px] text-slate-400" numberOfLines={1}>
            Espacio activo: {activeName}{profile.must_change_password ? " · debe cambiar contraseña" : ""}
          </Text>
        </View>
      </View>

      {!profile.is_root ? (
        <View className="flex-row items-center gap-1">
          <TouchableOpacity
            onPress={() => {
              setNewPassword("")
              setResetOpen(true)
            }}
            disabled={busy}
            className="p-1.5"
          >
            <KeyRound size={14} color="#4f46e5" />
          </TouchableOpacity>
          <TouchableOpacity onPress={deleteUser} disabled={busy} className="p-1.5">
            <Trash2 size={14} color="#e11d48" />
          </TouchableOpacity>
        </View>
      ) : null}

      <Modal visible={resetOpen} animationType="fade" transparent onRequestClose={() => setResetOpen(false)}>
        <View className="flex-1 justify-center px-6" style={{ backgroundColor: "rgba(0,0,0,0.35)" }}>
          <View className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xl">
            <View className="flex-row items-center justify-between mb-1">
              <Text className="text-sm font-semibold text-slate-800">Asignar contraseña temporal</Text>
              <TouchableOpacity onPress={() => setResetOpen(false)}><X size={18} color="#94a3b8" /></TouchableOpacity>
            </View>
            <Text className="text-[11px] text-slate-400 mb-3" numberOfLines={1}>{profile.email}</Text>
            <TextInput
              className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 mb-4"
              placeholder="Mínimo 6 caracteres"
              placeholderTextColor="#94a3b8"
              value={newPassword}
              onChangeText={setNewPassword}
              autoCapitalize="none"
            />
            <View className="flex-row gap-2">
              <TouchableOpacity
                onPress={() => setResetOpen(false)}
                disabled={busy}
                className="flex-1 h-10 rounded-xl border border-slate-200 bg-slate-50 items-center justify-center"
              >
                <Text className="text-xs font-semibold text-slate-600">Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={resetPassword}
                disabled={busy}
                className="flex-1 h-10 rounded-xl bg-indigo-600 items-center justify-center"
              >
                {busy ? <ActivityIndicator color="white" /> : <Text className="text-xs font-semibold text-white">Asignar</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  )
}
