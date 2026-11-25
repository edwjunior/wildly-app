-- Wildly · esquema inicial
-- Ejecuta este archivo en Supabase → SQL Editor, o con `supabase db push` si usas la CLI.
-- Todas las tablas tienen Row Level Security: cada usuario sólo ve y toca sus propias filas.
-- Las funciones de servidor (agente, bot, calendario) usan la clave secreta, que se salta RLS.

-- ───────────────────────── Perfiles ─────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  timezone text not null default 'Europe/Madrid',
  agent_enabled boolean not null default true,
  telegram_chat_id bigint unique,
  telegram_link_code text unique,
  telegram_link_expires_at timestamptz,
  calendar_token text unique,
  created_at timestamptz not null default now(),
  constraint calendar_token_length check (calendar_token is null or length(calendar_token) >= 32),
  constraint telegram_link_code_length check (telegram_link_code is null or length(telegram_link_code) >= 16)
);

alter table public.profiles enable row level security;

create policy "profiles: leer el propio" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profiles: actualizar el propio" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- El usuario sólo puede cambiar estas columnas. telegram_chat_id lo escribe únicamente el bot.
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (settings, timezone, agent_enabled, calendar_token, telegram_link_code, telegram_link_expires_at)
  on public.profiles to authenticated;

-- Perfil automático al registrarse
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Desvincular Telegram (el usuario no puede escribir telegram_chat_id directamente)
create function public.unlink_telegram() returns void
language sql security definer set search_path = '' as $$
  update public.profiles set telegram_chat_id = null where id = (select auth.uid());
$$;
revoke execute on function public.unlink_telegram() from public, anon;
grant execute on function public.unlink_telegram() to authenticated;

-- ───────────────────────── Ideas ─────────────────────────
create table public.ideas (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (length(id) between 1 and 64),
  title text not null default '',
  description text not null default '',
  status text not null default 'inbox' check (status in ('inbox', 'project', 'waiting', 'discarded', 'done')),
  ratings jsonb not null default '{}'::jsonb,
  priority smallint not null default 0 check (priority between 0 and 5),
  first_step text not null default '',
  notes text not null default '',
  still_alive boolean,
  color_index integer not null default 0 check (color_index >= 0),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Borrado lógico: así un móvil sin conexión no "resucita" ni pisa ideas de otro dispositivo.
  deleted_at timestamptz,
  primary key (user_id, id)
);

create index ideas_user_active on public.ideas (user_id) where deleted_at is null;

alter table public.ideas enable row level security;

create policy "ideas: todo sobre las propias" on public.ideas
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ───────────────────────── Horas registradas ─────────────────────────
create table public.log_entries (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null,
  week_key date not null,
  day smallint not null check (day between 0 and 6),
  idea_id text not null,
  hours real not null check (hours between 0 and 24),
  primary key (user_id, key)
);

alter table public.log_entries enable row level security;

create policy "log: todo sobre lo propio" on public.log_entries
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ───────────────────────── Avisos enviados por el agente ─────────────────────────
-- Memoria del agente: evita repetir el mismo aviso (dedupe_key único por usuario).
create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  dedupe_key text not null,
  kind text not null,
  idea_id text,
  body text not null,
  sent_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);

alter table public.notifications enable row level security;

create policy "notifications: leer las propias" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete on public.notifications from anon, authenticated;

-- ───────────────────────── Tiempo real ─────────────────────────
-- Las ideas que llegan por Telegram aparecen al momento en la app abierta.
alter publication supabase_realtime add table public.ideas;
