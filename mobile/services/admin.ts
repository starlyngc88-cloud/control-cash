import { supabase } from "@/lib/supabase"
import { invalidateCache } from "@/lib/queryCache"
import type { UserProfile, Workspace, WorkspaceMember } from "@/types/database"

const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL ?? "").trim().replace(/\/+$/, "")

export type AdminOverview = {
  workspaces: Workspace[]
  profiles: UserProfile[]
  members: WorkspaceMember[]
}

export async function adminAction(payload: Record<string, unknown>): Promise<void> {
  if (!WEB_URL) {
    throw new Error("Falta configurar EXPO_PUBLIC_WEB_URL en la app.")
  }

  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.access_token) {
    throw new Error("La sesión no es válida. Vuelve a iniciar sesión.")
  }

  const res = await fetch(`${WEB_URL}/api/admin`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify(payload),
  })

  const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string }
  if (!res.ok) {
    throw new Error(json.error || "No se pudo completar la acción.")
  }
  await invalidateCache(["families", "admin"])
}

export async function getAdminOverview(): Promise<AdminOverview> {
  const [ws, pr, mb] = await Promise.all([
    supabase.from("workspaces").select("*").order("name"),
    supabase.from("user_profiles").select("*").order("email"),
    supabase.from("workspace_members").select("*").order("created_at"),
  ])

  const error = ws.error || pr.error || mb.error
  if (error) throw new Error(error.message)

  return {
    workspaces: (ws.data ?? []) as Workspace[],
    profiles: (pr.data ?? []) as UserProfile[],
    members: (mb.data ?? []) as WorkspaceMember[],
  }
}
