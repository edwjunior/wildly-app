-- Historial de logs del servidor (avisos, errores y eventos clave).
-- Vercel Hobby sólo conserva 1 hora de logs; aquí quedan 30 días (el agente borra los antiguos).
-- Sin políticas RLS: sólo el servidor (clave secreta) puede leer y escribir.

create table public.server_logs (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  level text not null check (level in ('debug', 'info', 'warn', 'error')),
  event text not null,
  route text,
  request_id text,
  user_id uuid references auth.users (id) on delete set null,
  data jsonb not null default '{}'::jsonb
);

create index server_logs_created_at on public.server_logs (created_at desc);
create index server_logs_level_created_at on public.server_logs (level, created_at desc);
create index server_logs_request_id on public.server_logs (request_id);

alter table public.server_logs enable row level security;
revoke all on public.server_logs from anon, authenticated;
