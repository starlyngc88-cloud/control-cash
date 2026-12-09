"use client"

import { createContext, useContext, useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase"
import type { User } from "@supabase/supabase-js"
import type { UserProfile, Workspace, WorkspaceMember } from "@/types"

type Role = "admin" | "user" | null

type AuthContextValue = {
  user: User | null
  role: Role
  loading: boolean
  isAdmin: boolean
  isRoot: boolean
  profile: UserProfile | null
  workspaces: Workspace[]
  activeWorkspaceId: string | null
  activeWorkspace: Workspace | null
  mustChangePassword: boolean
  signIn: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
  refreshRole: () => Promise<void>
  refreshWorkspace: () => Promise<void>
  switchWorkspace: (workspaceId: string) => Promise<string | null>
  markPasswordChanged: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [role, setRole] = useState<Role>(null)
  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [activeWorkspaceId, setActiveWorkspaceIdState] = useState<string | null>(null)
  const router = useRouter()

  const fetchRole = useCallback(async (userEmail: string) => {
    const { data } = await supabase
      .from("user_roles")
      .select("role, allowed_user:allowed_users!inner(email)")
      .eq("allowed_user.email", userEmail)
      .maybeSingle()
    setRole(data?.role as Role ?? null)
  }, [])

  const loadWorkspaceContext = useCallback(async (uid: string) => {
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
  }, [])

  const refreshRole = useCallback(async () => {
    if (!user?.email) return
    await fetchRole(user.email)
  }, [user, fetchRole])

  const refreshWorkspace = useCallback(async () => {
    if (!user?.id) return
    await loadWorkspaceContext(user.id)
  }, [user, loadWorkspaceContext])

  useEffect(() => {
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (session?.user) {
        setUser(session.user)
        if (session.user.email) await fetchRole(session.user.email)
        await loadWorkspaceContext(session.user.id)
      }
      setLoading(false)
    }

    init()

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      if (session?.user) {
        if (session.user.email) fetchRole(session.user.email)
        loadWorkspaceContext(session.user.id)
      } else {
        setRole(null)
        setProfile(null)
        setWorkspaces([])
        setActiveWorkspaceIdState(null)
      }
    })

    return () => subscription.unsubscribe()
  }, [fetchRole, loadWorkspaceContext])

  const signIn = useCallback(async (email: string, password: string): Promise<string | null> => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      const msg = error.message
      if (msg.includes("Invalid login credentials")) return "⚠️ Contraseña incorrecta."
      if (msg.includes("Invalid email")) return "⚠️ Revisa el correo."
      if (msg.includes("Email not confirmed")) return "⚠️ Confirma tu correo antes de iniciar sesión."
      if (msg.includes("rate_limit") || msg.includes("rate limit")) return "⚠️ Demasiados intentos. Espera un momento."
      return `⚠️ ${msg}`
    }

    // Asegurar que tenga rol asignado
    const { data: allowed } = await supabase
      .from("allowed_users")
      .select("id")
      .eq("email", email.toLowerCase().trim())
      .maybeSingle()

    if (allowed) {
      const { data: existing } = await supabase
        .from("user_roles")
        .select("id")
        .eq("user_id", allowed.id)
        .maybeSingle()
      if (!existing) {
        await supabase.from("user_roles").insert({
          user_id: allowed.id,
          role: "user",
        })
      }
    }

    if (data.user) await loadWorkspaceContext(data.user.id)

    router.refresh()
    return null
  }, [router, loadWorkspaceContext])

  const switchWorkspace = useCallback(async (workspaceId: string): Promise<string | null> => {
    if (workspaceId === activeWorkspaceId) return null
    const { error } = await supabase.rpc("set_active_workspace", { p_workspace_id: workspaceId })
    if (error) return error.message
    setActiveWorkspaceIdState(workspaceId)
    return null
  }, [activeWorkspaceId])

  const markPasswordChanged = useCallback(async () => {
    const { error } = await supabase.rpc("mark_password_changed")
    if (error) throw error
    setProfile((prev) => (prev ? { ...prev, must_change_password: false } : prev))
  }, [])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
    setUser(null)
    setRole(null)
    setProfile(null)
    setWorkspaces([])
    setActiveWorkspaceIdState(null)
    router.push("/login")
    router.refresh()
  }, [router])

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? null

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        loading,
        isAdmin: role === "admin",
        isRoot: profile?.is_root ?? false,
        profile,
        workspaces,
        activeWorkspaceId,
        activeWorkspace,
        mustChangePassword: profile?.must_change_password ?? false,
        signIn,
        signOut,
        refreshRole,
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
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider")
  return ctx
}
