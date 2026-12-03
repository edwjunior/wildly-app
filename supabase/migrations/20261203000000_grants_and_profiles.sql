-- Permisos explícitos sobre las tablas y perfiles que falten.
--
-- RLS decide QUÉ FILAS puede tocar cada usuario, pero además el rol necesita permiso sobre
-- la TABLA. Los proyectos de Supabase recientes no siempre lo conceden por defecto, y sin él
-- toda consulta falla con "permission denied for table ...". Se puede ejecutar más de una vez.

-- App (usuarios con sesión): el acceso real a cada fila lo limitan las políticas RLS.
grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;
grant update (settings, timezone, agent_enabled, calendar_token, telegram_link_code, telegram_link_expires_at)
  on public.profiles to authenticated;
grant select, insert, update, delete on public.ideas to authenticated;
grant select, insert, update, delete on public.log_entries to authenticated;
grant select on public.notifications to authenticated;

-- Servidor (clave secreta): agente, bot, calendario y logs.
grant usage on schema public to service_role;
grant all on public.profiles, public.ideas, public.log_entries, public.notifications, public.server_logs
  to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Perfiles de usuarios creados antes de que existiera el trigger (p. ej. al probar el login
-- antes de ejecutar la primera migración). Sin perfil, la sincronización falla.
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;
