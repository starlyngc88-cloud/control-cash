-- ============================================================
-- Migration: Categorías para Mis tareas
-- Agrupa las tareas por categoría dentro de cada estado.
-- Ejecutar completo en el SQL Editor de Supabase antes de usar
-- la nueva gestión de categorías.
-- ============================================================

CREATE TABLE IF NOT EXISTS task_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Evita categorías duplicadas para un mismo usuario (sin distinguir mayúsculas).
CREATE UNIQUE INDEX IF NOT EXISTS idx_task_categories_user_name
  ON task_categories (user_id, lower(btrim(name)));

-- Las tareas existentes quedan con category_id NULL y se muestran en "General".
ALTER TABLE tasks
  ADD COLUMN IF NOT EXISTS category_id UUID REFERENCES task_categories(id) ON DELETE RESTRICT;

-- Consultas del tablero agrupadas por categoría.
CREATE INDEX IF NOT EXISTS idx_tasks_user_category
  ON tasks(user_id, category_id)
  WHERE deleted_at IS NULL;

-- RLS: cada usuario gestiona sus categorías (los admins ven todas,
-- igual que en el resto de tablas de KellyCash).
ALTER TABLE task_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "users_own_task_categories" ON task_categories;
CREATE POLICY "users_own_task_categories" ON task_categories
  FOR ALL USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM allowed_users au
      JOIN user_roles ur ON ur.user_id = au.id
      WHERE au.email = (auth.jwt() ->> 'email')
      AND ur.role = 'admin'
    )
  );
