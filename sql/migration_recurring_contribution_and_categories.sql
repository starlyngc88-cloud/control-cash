-- Migration: recurring commitments - aporte configurable + categorias propias
-- Ejecutar en Supabase/SQL local.

alter table recurring_commitments
  add column if not exists contribution_frequency text not null default 'monthly'
    check (contribution_frequency in ('monthly', 'biweekly', 'weekly'));

-- permitir categorías personalizadas (antes había CHECK fijo)
alter table recurring_commitments drop constraint if exists recurring_commitments_category_check;

create table if not exists recurring_commitment_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 200),
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create index if not exists idx_recurring_commitment_categories_user
  on recurring_commitment_categories (user_id, name);

alter table recurring_commitment_categories enable row level security;

drop policy if exists "users_own_recurring_commitment_categories" on recurring_commitment_categories;
create policy "users_own_recurring_commitment_categories" on recurring_commitment_categories
  for all using (
    user_id = auth.uid()
    or exists (
      select 1 from allowed_users au
      join user_roles ur on ur.user_id = au.id
      where au.email = (auth.jwt() ->> 'email')
      and ur.role = 'admin'
    )
  );

-- sembrar categorías base por usuario que ya tenga compromisos
insert into recurring_commitment_categories (user_id, name)
select distinct rc.user_id, rc.category
from recurring_commitments rc
where rc.category is not null and btrim(rc.category) <> ''
on conflict (user_id, name) do nothing;
