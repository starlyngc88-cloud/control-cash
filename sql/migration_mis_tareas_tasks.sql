-- ============================================================
-- Migration: Mis tareas (tabla tasks)
-- Sección /mis-tareas de KellyCash.
-- Ejecutar completo en el SQL Editor de Supabase antes de usar la sección.
-- ============================================================

CREATE TABLE IF NOT EXISTS tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  description TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 500),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'done')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  due_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced')),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1)
);

-- Mantiene updated_at y version en cada actualización (incluido el borrado lógico).
CREATE OR REPLACE FUNCTION tasks_touch_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  NEW.version = OLD.version + 1;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_tasks_touch_updated_at ON tasks;
CREATE TRIGGER trg_tasks_touch_updated_at
  BEFORE UPDATE ON tasks
  FOR EACH ROW
  EXECUTE FUNCTION tasks_touch_updated_at();

-- Consultas del tablero: tareas activas por usuario y estado.
CREATE INDEX IF NOT EXISTS idx_tasks_user_status
  ON tasks(user_id, status)
  WHERE deleted_at IS NULL;

-- Sincronización futura con la app móvil.
CREATE INDEX IF NOT EXISTS idx_tasks_user_updated
  ON tasks(user_id, updated_at DESC);

-- RLS: cada usuario solo ve y modifica sus tareas (los admins ven todas,
-- igual que en el resto de tablas de KellyCash).
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "users_own_tasks" ON tasks;
CREATE POLICY "users_own_tasks" ON tasks
  FOR ALL USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM allowed_users au
      JOIN user_roles ur ON ur.user_id = au.id
      WHERE au.email = (auth.jwt() ->> 'email')
      AND ur.role = 'admin'
    )
  );
