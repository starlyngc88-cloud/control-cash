import { NextResponse } from "next/server"
import { createAdminClient, requireRoot } from "@/lib/supabase-admin"

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

// Orden de borrado: primero los hijos, luego los padres (respeta llaves foráneas).
const WORKSPACE_DELETE_ORDER = [
  "tasks",
  "saving_movements",
  "commitment_payments",
  "amortization_schedules",
  "expenses",
  "income",
  "future_expenses",
  "commitments",
  "budget_categories",
  "monthly_budgets",
  "savings",
  "saving_categories",
  "future_expense_categories",
  "income_categories",
  "expense_categories",
  "people",
  "budget_templates",
  "recurring_commitments",
  "recurring_commitment_categories",
  "task_categories",
]

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

export async function POST(request: Request) {
  let admin
  try {
    admin = createAdminClient()
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 })
  }

  const root = await requireRoot(admin, request)
  if (!root) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 })
  }

  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: "Cuerpo inválido" }, { status: 400 })
  }

  const action = asString(body.action)
  const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status })

  try {
    switch (action) {
      case "create_workspace": {
        const name = asString(body.name)
        const kindRaw = asString(body.kind)
        const kind = ["family", "business", "personal"].includes(kindRaw) ? kindRaw : "family"
        if (!name) return fail("El nombre de la familia es obligatorio.")
        const { data, error } = await admin
          .from("workspaces")
          .insert({ name, kind, created_by: root.id })
          .select()
          .single()
        if (error) return fail(error.message)
        return NextResponse.json({ ok: true, workspace: data })
      }

      case "update_workspace": {
        const workspaceId = asString(body.workspace_id)
        const name = asString(body.name)
        const kindRaw = asString(body.kind)
        if (!workspaceId) return fail("Familia inválida.")
        const updates: { name?: string; kind?: string } = {}
        if (name) updates.name = name
        if (["family", "business", "personal"].includes(kindRaw)) updates.kind = kindRaw
        if (Object.keys(updates).length === 0) return fail("Nada que actualizar.")
        const { error } = await admin.from("workspaces").update(updates).eq("id", workspaceId)
        if (error) return fail(error.message)
        return NextResponse.json({ ok: true })
      }

      case "delete_workspace": {
        const workspaceId = asString(body.workspace_id)
        if (!workspaceId) return fail("Familia inválida.")

        // Borra todos los datos del espacio en orden de dependencias.
        for (const table of WORKSPACE_DELETE_ORDER) {
          const { error } = await admin.from(table).delete().eq("workspace_id", workspaceId)
          if (error) return fail(`No se pudieron eliminar los datos de ${table}: ${error.message}`)
        }

        const { error: memErr } = await admin.from("workspace_members").delete().eq("workspace_id", workspaceId)
        if (memErr) return fail(memErr.message)

        const { error: profErr } = await admin
          .from("user_profiles")
          .update({ active_workspace_id: null })
          .eq("active_workspace_id", workspaceId)
        if (profErr) return fail(profErr.message)

        const { error } = await admin.from("workspaces").delete().eq("id", workspaceId)
        if (error) return fail(error.message)
        return NextResponse.json({ ok: true })
      }

      case "create_user": {
        const email = asString(body.email).toLowerCase()
        const password = asString(body.password)
        const workspaceId = asString(body.workspace_id) || null
        if (!EMAIL_RE.test(email)) return fail("Correo inválido.")
        if (password.length < 6) return fail("La contraseña temporal debe tener al menos 6 caracteres.")

        const { data: created, error: createErr } = await admin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
        })
        if (createErr || !created?.user) return fail(createErr?.message ?? "No se pudo crear el usuario.")
        const uid = created.user.id

        const { error: profErr } = await admin.from("user_profiles").insert({
          user_id: uid,
          email,
          is_root: false,
          must_change_password: true,
          active_workspace_id: workspaceId,
        })
        if (profErr) {
          await admin.auth.admin.deleteUser(uid)
          return fail(profErr.message)
        }

        if (workspaceId) {
          const { error: memErr } = await admin.from("workspace_members").insert({
            workspace_id: workspaceId,
            user_id: uid,
            email,
            role: "member",
            status: "active",
            is_default: true,
          })
          if (memErr) {
            await admin.from("user_profiles").delete().eq("user_id", uid)
            await admin.auth.admin.deleteUser(uid)
            return fail(memErr.message)
          }
        }

        return NextResponse.json({ ok: true, user_id: uid })
      }

      case "reset_password": {
        const userId = asString(body.user_id)
        const password = asString(body.password)
        if (!userId) return fail("Usuario inválido.")
        if (password.length < 6) return fail("La contraseña temporal debe tener al menos 6 caracteres.")
        const { data: prof } = await admin.from("user_profiles").select("is_root").eq("user_id", userId).maybeSingle()
        if (prof?.is_root) return fail("No puedes resetear la contraseña del root.")

        const { error } = await admin.auth.admin.updateUserById(userId, { password })
        if (error) return fail(error.message)
        await admin.from("user_profiles").update({ must_change_password: true }).eq("user_id", userId)
        return NextResponse.json({ ok: true })
      }

      case "add_member": {
        const workspaceId = asString(body.workspace_id)
        const email = asString(body.email).toLowerCase()
        if (!workspaceId) return fail("Familia inválida.")
        if (!EMAIL_RE.test(email)) return fail("Correo inválido.")

        const { data: prof } = await admin
          .from("user_profiles")
          .select("user_id, active_workspace_id")
          .ilike("email", email)
          .maybeSingle()
        if (!prof) return fail("Ese usuario no existe. Créalo primero.")

        const { data: existing } = await admin
          .from("workspace_members")
          .select("id")
          .eq("workspace_id", workspaceId)
          .eq("user_id", prof.user_id)
          .maybeSingle()

        if (existing) {
          const { error } = await admin
            .from("workspace_members")
            .update({ status: "active", role: "member", email })
            .eq("id", existing.id)
          if (error) return fail(error.message)
        } else {
          const { error } = await admin.from("workspace_members").insert({
            workspace_id: workspaceId,
            user_id: prof.user_id,
            email,
            role: "member",
            status: "active",
            is_default: true,
          })
          if (error) return fail(error.message)
        }

        if (!prof.active_workspace_id) {
          await admin.from("user_profiles").update({ active_workspace_id: workspaceId }).eq("user_id", prof.user_id)
        }
        return NextResponse.json({ ok: true })
      }

      case "remove_member": {
        const workspaceId = asString(body.workspace_id)
        const userId = asString(body.user_id)
        if (!workspaceId || !userId) return fail("Datos inválidos.")

        const { data: member } = await admin
          .from("workspace_members")
          .select("role")
          .eq("workspace_id", workspaceId)
          .eq("user_id", userId)
          .maybeSingle()

        if (member?.role === "owner") {
          const { count } = await admin
            .from("workspace_members")
            .select("id", { count: "exact", head: true })
            .eq("workspace_id", workspaceId)
            .eq("role", "owner")
          if ((count ?? 0) <= 1) return fail("No puedes quitar al único dueño de la familia.")
        }

        const { error } = await admin
          .from("workspace_members")
          .delete()
          .eq("workspace_id", workspaceId)
          .eq("user_id", userId)
        if (error) return fail(error.message)

        const { data: prof } = await admin
          .from("user_profiles")
          .select("active_workspace_id")
          .eq("user_id", userId)
          .maybeSingle()
        if (prof?.active_workspace_id === workspaceId) {
          const { data: other } = await admin
            .from("workspace_members")
            .select("workspace_id")
            .eq("user_id", userId)
            .eq("status", "active")
            .limit(1)
            .maybeSingle()
          await admin
            .from("user_profiles")
            .update({ active_workspace_id: other?.workspace_id ?? null })
            .eq("user_id", userId)
        }
        return NextResponse.json({ ok: true })
      }

      case "delete_user": {
        const userId = asString(body.user_id)
        if (!userId) return fail("Usuario inválido.")
        if (userId === root.id) return fail("No puedes eliminar tu propia cuenta de root.")
        const { data: prof } = await admin.from("user_profiles").select("is_root").eq("user_id", userId).maybeSingle()
        if (prof?.is_root) return fail("No puedes eliminar a otro root.")

        await admin.from("workspace_members").delete().eq("user_id", userId)
        await admin.from("user_profiles").delete().eq("user_id", userId)
        const { error } = await admin.auth.admin.deleteUser(userId)
        if (error) return fail(error.message)
        return NextResponse.json({ ok: true })
      }

      default:
        return fail("Acción desconocida.")
    }
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 })
  }
}
