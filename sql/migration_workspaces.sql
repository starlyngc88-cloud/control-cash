-- ============================================================
-- KellyCash - Multi-tenant por "workspaces" (Paso 2)
-- Aislamiento de datos por workspace activo, a nivel de Postgres.
--
-- Idempotente: se puede ejecutar varias veces sin efectos adversos.
-- NO borra datos. Solo agrega columna, funciones, políticas y triggers.
--
-- Ejecutar completo en el SQL Editor de Supabase.
-- ============================================================

-- ------------------------------------------------------------
-- 1) Columna de workspace activo en user_profiles
-- ------------------------------------------------------------
ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS active_workspace_id uuid
  REFERENCES public.workspaces(id) ON DELETE SET NULL;

-- Backfill: usa la membresía activa marcada como default (o la más antigua).
UPDATE public.user_profiles up
SET active_workspace_id = sub.workspace_id
FROM (
  SELECT DISTINCT ON (user_id) user_id, workspace_id
  FROM public.workspace_members
  WHERE status = 'active'
  ORDER BY user_id, is_default DESC NULLS LAST, created_at ASC
) sub
WHERE up.user_id = sub.user_id
  AND up.active_workspace_id IS NULL;

-- ------------------------------------------------------------
-- 2) Funciones auxiliares (SECURITY DEFINER para evitar recursión RLS)
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.app_is_root()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT is_root FROM public.user_profiles WHERE user_id = auth.uid()),
    false
  );
$$;

CREATE OR REPLACE FUNCTION public.app_is_member(p_workspace_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workspace_members
    WHERE workspace_id = p_workspace_id
      AND user_id = auth.uid()
      AND status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.app_active_workspace()
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT active_workspace_id FROM public.user_profiles WHERE user_id = auth.uid()),
    (SELECT workspace_id FROM public.workspace_members
       WHERE user_id = auth.uid() AND status = 'active'
       ORDER BY is_default DESC NULLS LAST, created_at ASC
       LIMIT 1)
  );
$$;

-- ------------------------------------------------------------
-- 3) RPCs usadas por el cliente
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_active_workspace(p_workspace_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'No autenticado';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.workspace_members
    WHERE workspace_id = p_workspace_id
      AND user_id = auth.uid()
      AND status = 'active'
  ) THEN
    RAISE EXCEPTION 'No perteneces a este espacio de trabajo';
  END IF;
  UPDATE public.user_profiles
  SET active_workspace_id = p_workspace_id
  WHERE user_id = auth.uid();
END;
$$;

CREATE OR REPLACE FUNCTION public.mark_password_changed()
RETURNS void
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.user_profiles
  SET must_change_password = false
  WHERE user_id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.set_active_workspace(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mark_password_changed() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_active_workspace(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_password_changed() TO authenticated;

GRANT EXECUTE ON FUNCTION public.app_is_root() TO authenticated;
GRANT EXECUTE ON FUNCTION public.app_is_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.app_active_workspace() TO authenticated;

-- ------------------------------------------------------------
-- 4) Trigger: estampar workspace_id en cada INSERT
--    Si el usuario tiene workspace activo, ese manda.
--    Si no (service role / sin perfil), se respeta el valor provisto/default.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.app_set_workspace_id()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.workspace_id := COALESCE(public.app_active_workspace(), NEW.workspace_id);
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'people','income_categories','income','expenses','expense_categories',
    'budget_templates','budget_categories','monthly_budgets','saving_categories',
    'savings','saving_movements','future_expense_categories','future_expenses',
    'commitments','commitment_payments','amortization_schedules',
    'recurring_commitments','recurring_commitment_categories',
    'task_categories','tasks'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_set_workspace_id ON public.%I;', t);
    EXECUTE format(
      'CREATE TRIGGER trg_set_workspace_id BEFORE INSERT ON public.%I FOR EACH ROW EXECUTE FUNCTION public.app_set_workspace_id();',
      t
    );
  END LOOP;
END $$;

-- ------------------------------------------------------------
-- 5) RLS: tablas nuevas de gestión (workspaces / members / profiles)
-- ------------------------------------------------------------
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "workspaces_select" ON public.workspaces;
CREATE POLICY "workspaces_select" ON public.workspaces
  FOR SELECT TO authenticated
  USING (public.app_is_root() OR public.app_is_member(id));
DROP POLICY IF EXISTS "workspaces_root_write" ON public.workspaces;
CREATE POLICY "workspaces_root_write" ON public.workspaces
  FOR ALL TO authenticated
  USING (public.app_is_root())
  WITH CHECK (public.app_is_root());

ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "wm_select" ON public.workspace_members;
CREATE POLICY "wm_select" ON public.workspace_members
  FOR SELECT TO authenticated
  USING (public.app_is_root() OR user_id = auth.uid() OR public.app_is_member(workspace_id));
DROP POLICY IF EXISTS "wm_root_write" ON public.workspace_members;
CREATE POLICY "wm_root_write" ON public.workspace_members
  FOR ALL TO authenticated
  USING (public.app_is_root())
  WITH CHECK (public.app_is_root());

ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "up_select" ON public.user_profiles;
CREATE POLICY "up_select" ON public.user_profiles
  FOR SELECT TO authenticated
  USING (public.app_is_root() OR user_id = auth.uid());
DROP POLICY IF EXISTS "up_update_self" ON public.user_profiles;
CREATE POLICY "up_update_self" ON public.user_profiles
  FOR UPDATE TO authenticated
  USING (public.app_is_root() OR user_id = auth.uid())
  WITH CHECK (public.app_is_root() OR user_id = auth.uid());
DROP POLICY IF EXISTS "up_insert_root" ON public.user_profiles;
CREATE POLICY "up_insert_root" ON public.user_profiles
  FOR INSERT TO authenticated
  WITH CHECK (public.app_is_root());
DROP POLICY IF EXISTS "up_delete_root" ON public.user_profiles;
CREATE POLICY "up_delete_root" ON public.user_profiles
  FOR DELETE TO authenticated
  USING (public.app_is_root());

-- Guardia: evita que un usuario no-root se auto-promueva o cambie su correo
-- y valida que el workspace activo sea uno al que pertenece.
CREATE OR REPLACE FUNCTION public.app_guard_user_profile()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.app_is_root() THEN
    IF NEW.is_root IS DISTINCT FROM OLD.is_root THEN
      RAISE EXCEPTION 'No puedes cambiar tu nivel de acceso';
    END IF;
    IF NEW.email IS DISTINCT FROM OLD.email THEN
      RAISE EXCEPTION 'No puedes cambiar tu correo';
    END IF;
    IF NEW.active_workspace_id IS DISTINCT FROM OLD.active_workspace_id
       AND NOT EXISTS (
         SELECT 1 FROM public.workspace_members
         WHERE workspace_id = NEW.active_workspace_id
           AND user_id = OLD.user_id
           AND status = 'active'
       ) THEN
      RAISE EXCEPTION 'No perteneces a ese espacio de trabajo';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_user_profile ON public.user_profiles;
CREATE TRIGGER trg_guard_user_profile
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW EXECUTE FUNCTION public.app_guard_user_profile();

-- ------------------------------------------------------------
-- 6) RLS: tablas de negocio -> aisladas por workspace activo
-- ------------------------------------------------------------
DO $$
DECLARE
  t text;
  pol record;
  tables text[] := ARRAY[
    'people','income_categories','income','expenses','expense_categories',
    'budget_templates','budget_categories','monthly_budgets','saving_categories',
    'savings','saving_movements','future_expense_categories','future_expenses',
    'commitments','commitment_payments','amortization_schedules',
    'recurring_commitments','recurring_commitment_categories',
    'task_categories','tasks'
  ];
  cond text := 'workspace_id = public.app_active_workspace() AND (public.app_is_member(workspace_id) OR public.app_is_root())';
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
    -- Eliminar TODAS las políticas existentes de la tabla, incluidas
    -- políticas permisivas por defecto de Supabase (evita que se sumen con OR).
    FOR pol IN
      SELECT policyname FROM pg_policies
      WHERE schemaname = 'public' AND tablename = t
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', pol.policyname, t);
    END LOOP;
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (%s) WITH CHECK (%s);',
      'workspace_isolation_' || t, t, cond, cond
    );
  END LOOP;
END $$;

-- ------------------------------------------------------------
-- 7) Verificación (debe mostrar cada usuario con su workspace activo)
-- ------------------------------------------------------------
SELECT user_id, email, is_root, must_change_password, active_workspace_id
FROM public.user_profiles
ORDER BY is_root DESC, email;
