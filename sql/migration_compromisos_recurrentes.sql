-- Migration: Compromisos Recurrentes y Ahorro Programado
-- Tabla nueva. No modifica ni elimina tablas existentes.

create table if not exists recurring_commitments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 200),
  description text not null default '' check (char_length(description) <= 500),
  category text not null default 'otros'
    check (category in ('seguros', 'mantenimiento', 'impuestos', 'suscripciones', 'otros')),
  target_amount numeric(12,2) not null check (target_amount > 0),
  saved_amount numeric(12,2) not null default 0 check (saved_amount >= 0),
  next_due_date date not null,
  frequency text not null default 'annual'
    check (frequency in ('monthly', 'quarterly', 'semiannual', 'annual', 'custom')),
  custom_months integer check (custom_months is null or custom_months between 1 and 120),
  cycle_start_date date not null default current_date,
  status text not null default 'active'
    check (status in ('active', 'paid', 'paused')),
  last_paid_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function recurring_commitments_touch_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_recurring_commitments_touch_updated_at on recurring_commitments;
create trigger trg_recurring_commitments_touch_updated_at
  before update on recurring_commitments
  for each row
  execute function recurring_commitments_touch_updated_at();

create index if not exists idx_recurring_commitments_user_due
  on recurring_commitments (user_id, next_due_date);
create index if not exists idx_recurring_commitments_user_status
  on recurring_commitments (user_id, status);

alter table recurring_commitments enable row level security;

drop policy if exists "users_own_recurring_commitments" on recurring_commitments;
create policy "users_own_recurring_commitments" on recurring_commitments
  for all using (
    user_id = auth.uid()
    or exists (
      select 1 from allowed_users au
      join user_roles ur on ur.user_id = au.id
      where au.email = (auth.jwt() ->> 'email')
      and ur.role = 'admin'
    )
  );
