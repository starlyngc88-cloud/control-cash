import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react"
import { supabase } from "@/lib/supabase"
import { clearCache, initCache } from "@/lib/queryCache"
import { findOrCreatePersonForUser } from "@/services/api"
import type { Person, UserProfile, Workspace, WorkspaceMember } from "@/types/database"
import type { Session, User } from "@supabase/supabase-js"

const DEBUG_LOGS = typeof __DEV__ !== "undefined" ? __DEV__ : true

type Role = "admin" | "user" | null

type AuthContextType = {
  user: User | null
  session: Session | null
  loading: boolean
  contextReady: boolean
  person: Person | null
  role: Role
  profile: UserProfile | null
  workspaces: Workspace[]
  activeWorkspaceId: string | null
  activeWorkspace: Workspace | null
  isRoot: boolean
  mustChangePassword: boolean
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  signOut: () => Promise<void>
  resetPassword: (email: string) => Promise<{ error: string | null }>
  updatePassword: (password: string) => Promise<{ error: string | null }>
  refreshWorkspace: () => Promise<void>
  switchWorkspace: (workspaceId: string) => Promise<string | null>
  markPasswordChanged: () => Promise<void>
}

const AuthContext = createContext<AuthContextType>({
  user: null, session: null, loading: true, contextReady: false, person: null, role: null,
  profile: null, workspaces: [], activeWorkspaceId: null, activeWorkspace: null,
  isRoot: false, mustChangePassword: false,
  signIn: async () => ({ error: "Not initialized" }),
  signOut: async () => {},
  resetPassword: async () => ({ error: "Not initialized" }),
  updatePassword: async () => ({ error: "Not initialized" }),
  refreshWorkspace: async () => {},
  switchWorkspace: async () => "Not initialized",
  markPasswordChanged: async () => {},
})

async function loadPerson(userId: string, email: string): Promise<Person | null> {
  try {
    return await findOrCreatePersonForUser(userId, email)
  } catch (err) {
    console.error("[KellyCash][Mobile][Auth] Failed to load/create person", err)
    return null
  }
}

async function loadRole(email: string): Promise<Role> {
  const { data } = await supabase
    .from("user_roles")
    .select("role, allowed_user:allowed_users!inner(email)")
    .eq("allowed_user.email", email)
    .maybeSingle()
  return (data?.role as Role) ?? null
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [contextReady, setContextReady] = useState(false)
  const [person, setPerson] = useState<Person | null>(null)
  const [role, setRole] = useState<Role>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [activeWorkspaceId, setActiveWorkspaceIdState] = useState<string | null>(null)

  const loadWorkspaceContext = useCallback(async (uid: string) => {
    try {
      const [{ data: profileData }, { data: membershipData }] = await Promise.all([
        supabase.from("user_profiles").select("*").eq("user_id", uid).maybeSingle(),
        supabase
          .from("workspace_members")
          .select("*")
          .eq("user_id", uid)
          .eq("status", "active"),
      ])

      const memberships = (membershipData ?? []) as WorkspaceMember[]
      const wsIds = [...new Set(memberships.map((m) => m.workspace_id))]
      let wsList: Workspace[] = []
      if (wsIds.length > 0) {
        const { data: wsData } = await supabase.from("workspaces").select("*").in("id", wsIds)
        wsList = ((wsData ?? []) as Workspace[]).sort((a, b) => a.name.localeCompare(b.name))
      }

      const prof = (profileData as UserProfile | null) ?? null
      const preferred =
        prof?.active_workspace_id ??
        memberships.find((m) => m.is_default)?.workspace_id ??
        wsList[0]?.id ??
        null

      setProfile(prof)
      setWorkspaces(wsList)
      setActiveWorkspaceIdState(preferred)
    } catch (error) {
      console.error("[KellyCash][Mobile][Auth] Failed to load workspace context", error)
    } finally {
      setContextReady(true)
    }
  }, [])

  const refreshWorkspace = useCallback(async () => {
    if (!user?.id) return
    await loadWorkspaceContext(user.id)
  }, [user, loadWorkspaceContext])

  const bootstrapUser = useCallback(async (authUser: User) => {
    if (authUser.email) {
      loadRole(authUser.email).then(setRole).catch(() => setRole(null))
      loadPerson(authUser.id, authUser.email).then(setPerson).catch(() => setPerson(null))
    }
    await loadWorkspaceContext(authUser.id)
  }, [loadWorkspaceContext])

  useEffect(() => {
    let active = true
    void initCache()
    const timeout = setTimeout(() => {
      if (active) {
        console.warn("[KellyCash][Mobile][Auth] getSession tardó demasiado, se fuerza salir del estado de carga")
        setLoading(false)
      }
    }, 8000)

    supabase.auth.getSession()
      .then(({ data: { session } }) => {
        if (!active) return
        if (DEBUG_LOGS) {
          console.log("[KellyCash][Mobile][Auth] init session", {
            userId: session?.user?.id ?? null,
            email: session?.user?.email ?? null,
            expiresAt: session?.expires_at ?? null,
          })
        }
        setSession(session)
        setUser(session?.user ?? null)
        setLoading(false)
        if (session?.user) {
          bootstrapUser(session.user)
        }
      })
      .catch((error) => {
        console.error("[KellyCash][Mobile][Auth] getSession failed", error)
        if (active) setLoading(false)
      })
      .finally(() => clearTimeout(timeout))

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (DEBUG_LOGS) {
        console.log("[KellyCash][Mobile][Auth] state changed", {
          event,
          userId: session?.user?.id ?? null,
          email: session?.user?.email ?? null,
          expiresAt: session?.expires_at ?? null,
        })
      }
      setSession(session)
      setUser(session?.user ?? null)
      setLoading(false)
      if (session?.user) {
        bootstrapUser(session.user)
      } else {
        setPerson(null)
        setRole(null)
        setProfile(null)
        setWorkspaces([])
        setActiveWorkspaceIdState(null)
        setContextReady(false)
        void clearCache()
      }
    })

    return () => {
      active = false
      clearTimeout(timeout)
      subscription.unsubscribe()
    }
  }, [bootstrapUser])

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      const msg = error.message
      if (msg.includes("Invalid login credentials")) return { error: "⚠️ Contraseña o correo incorrectos." }
      if (msg.includes("Invalid email")) return { error: "⚠️ Revisa el correo." }
      if (msg.includes("Email not confirmed")) return { error: "⚠️ Confirma tu correo antes de iniciar sesión." }
      if (msg.includes("rate_limit") || msg.includes("rate limit")) return { error: "⚠️ Demasiados intentos. Espera un momento." }
      return { error: `⚠️ ${msg}` }
    }
    if (data.user) await bootstrapUser(data.user)
    return { error: null }
  }

  const switchWorkspace = useCallback(async (workspaceId: string): Promise<string | null> => {
    if (workspaceId === activeWorkspaceId) return null
    const { error } = await supabase.rpc("set_active_workspace", { p_workspace_id: workspaceId })
    if (error) return error.message
    setActiveWorkspaceIdState(workspaceId)
    if (user?.email) {
      loadPerson(user.id, user.email).then(setPerson).catch(() => {})
    }
    return null
  }, [activeWorkspaceId, user])

  const markPasswordChanged = useCallback(async () => {
    const { error } = await supabase.rpc("mark_password_changed")
    if (error) throw error
    setProfile((prev) => (prev ? { ...prev, must_change_password: false } : prev))
  }, [])

  const signOut = async () => {
    await supabase.auth.signOut()
    await clearCache()
    setUser(null)
    setSession(null)
    setPerson(null)
    setRole(null)
    setProfile(null)
    setWorkspaces([])
    setActiveWorkspaceIdState(null)
    setContextReady(false)
  }

  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: "kellycash://reset-password",
    })
    return { error: error ? `⚠️ ${error.message}` : null }
  }

  const updatePassword = async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password })
    return { error: error ? `⚠️ ${error.message}` : null }
  }

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? null

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        contextReady,
        person,
        role,
        profile,
        workspaces,
        activeWorkspaceId,
        activeWorkspace,
        isRoot: profile?.is_root ?? false,
        mustChangePassword: profile?.must_change_password ?? false,
        signIn,
        signOut,
        resetPassword,
        updatePassword,
        refreshWorkspace,
        switchWorkspace,
        markPasswordChanged,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
