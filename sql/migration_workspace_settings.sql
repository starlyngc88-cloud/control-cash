-- =============================================
-- Workspace settings (currency + language) per workspace
-- Idempotente y aditivo. No toca datos financieros.
-- =============================================

alter table public.workspaces
  add column if not exists currency text not null default 'COP';

alter table public.workspaces
  add column if not exists language text not null default 'standard';

-- Reglas de validación (idempotentes)
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'workspaces_currency_chk'
  ) then
    alter table public.workspaces
      add constraint workspaces_currency_chk check (currency in ('COP', 'EUR'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'workspaces_language_chk'
  ) then
    alter table public.workspaces
      add constraint workspaces_language_chk check (language in ('standard', 'kellycaribe'));
  end if;
end $$;

-- Conservar cómo lo ve hoy el usuario: "Familia GC" queda en EUR.
update public.workspaces
  set currency = 'EUR'
  where name = 'Familia GC';

-- RPC: permite a cualquier miembro (o al root) actualizar la configuración
-- visible del espacio. SECURITY DEFINER para saltar el RLS de escritura
-- (solo root escribe directo en workspaces).
create or replace function public.update_workspace_settings(
  p_workspace_id uuid,
  p_currency text default null,
  p_language text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'No autenticado';
  end if;

  if not (public.app_is_member(p_workspace_id) or public.app_is_root()) then
    raise exception 'No perteneces a este espacio de trabajo';
  end if;

  if p_currency is not null and p_currency not in ('COP', 'EUR') then
    raise exception 'Moneda inválida';
  end if;

  if p_language is not null and p_language not in ('standard', 'kellycaribe') then
    raise exception 'Idioma inválido';
  end if;

  update public.workspaces
    set currency = coalesce(p_currency, currency),
        language = coalesce(p_language, language)
    where id = p_workspace_id;
end;
$$;

revoke all on function public.update_workspace_settings(uuid, text, text) from public;
grant execute on function public.update_workspace_settings(uuid, text, text) to authenticated;
