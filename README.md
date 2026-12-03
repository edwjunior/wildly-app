# Wildly · Organizador de ideas

Aplicación personal para **capturar ideas antes de que se esfumen** (escribiéndolas o dictándolas), analizarlas con criterios ponderados, decidir cuáles merecen ser proyecto y **repartir las horas de la semana** entre los proyectos activos. Un **agente** te escribe por Telegram cada mañana y tus bloques aparecen en tu **calendario**.

Pensada para el móvil (se instala como app y funciona sin conexión) y usable también en escritorio.

## Arquitectura

```
 Móvil / navegador (PWA)                     Vercel                          Servicios
┌──────────────────────────┐   HTTPS   ┌──────────────────────────┐
│ React + Zustand          │──────────▶│ /api/transcribe          │──▶ Gemini API (voz → texto)
│ localStorage (offline)   │           │ /api/telegram  (webhook) │◀─▶ Telegram Bot API
│ services/sync.ts ────────┼──┐        │ /api/agent     (cron)    │──▶ Claude API (textos del agente)
└──────────────────────────┘  │        │ /api/calendar  (iCal)    │◀── Google / Apple Calendar
                              │        └────────────┬─────────────┘
                              │   supabase-js (RLS) │ clave secreta
                              ▼                     ▼
                        ┌──────────────────────────────────┐
                        │ Supabase: Auth + Postgres (RLS)  │
                        └──────────────────────────────────┘
```

- **Local-first**: la app lee y escribe siempre en su store local; con sesión iniciada, `services/sync.ts` replica cada cambio en Supabase y descarga lo nuevo (p. ej. ideas que llegan por Telegram, en tiempo real).
- **Sin sesión o sin Supabase configurado** la app funciona igual que antes, sólo en el dispositivo.
- La lógica de negocio (`src/domain/`) es la misma en el navegador y en el servidor: el agente y el calendario calculan exactamente el mismo plan semanal que ves en la app.

## Stack

| Pieza | Elección | Por qué |
| --- | --- | --- |
| Frontend | **Vite 8 + React 19 + TypeScript 6** | Web estática; el único código de servidor son 4 funciones pequeñas. |
| Estado | **Zustand 5** (`persist` en localStorage) | Funciona sin conexión; la sincronización va aparte. |
| Validación | **Zod 4** | Todo dato que entra (almacenamiento, copias, base de datos, Telegram, IA) se valida. |
| Datos y auth | **Supabase** (Postgres + Auth con código por email) | Row Level Security: cada usuario sólo ve sus filas. |
| Servidor | **Vercel Functions** (`api/`) + **Vercel Cron** | Mismo despliegue que la web, sin infraestructura aparte. |
| Voz | **Gemini API** (capa gratuita) | Transcribe audio de iPhone (MP4) y Android (WebM) y de Telegram (OGG). |
| Agente | Reglas propias + **Claude** (`claude-opus-5-5`, opcional) | Las reglas deciden qué avisar; Claude redacta preguntas y el balance semanal. |
| Avisos | **Bot de Telegram** | Fiable en cualquier móvil; también sirve para mandar ideas. |
| Calendario | **Suscripción iCal** propia | Gratis, sin dar permisos sobre tu cuenta de Google. |
| PWA | vite-plugin-pwa (Workbox) | Instalable y sin conexión. |
| Calidad | ESLint 10, Vitest 5, Prettier | `pnpm run check` lo pasa todo. |

## Puesta en marcha paso a paso

Requiere Node 22+ (ver `.nvmrc`). Sin hacer nada de esto, `pnpm install && pnpm run dev` ya arranca la app en modo local.

### 1. Supabase

1. Crea un proyecto en [supabase.com](https://supabase.com) (región Europa).
2. **SQL Editor** → pega y ejecuta, en orden, los archivos de [`supabase/migrations/`](supabase/migrations/): `20261125000000_init.sql`, `20261128000000_server_logs.sql` y `20261203000000_grants_and_profiles.sql`.
3. **Authentication → Sign In / Providers → Email**: activado. Desactiva *Confirm email* si quieres entrar sólo con el código.
4. **Authentication → Emails → Magic Link**: cambia la plantilla para que incluya el código, p. ej. `<p>Tu código para entrar en Wildly: <b>{{ .Token }}</b></p>`. (La app usa código en lugar de enlace porque los enlaces abren Safari y no la app instalada.)
5. **Project Settings → API Keys**: copia la *publishable key* y crea una *secret key*.

> El email por defecto de Supabase tiene un límite de pocos envíos por hora; para uso personal sobra. Si se queda corto, configura un SMTP propio (p. ej. Resend) en Authentication → SMTP.

### 2. Gemini (voz)

Crea una clave gratuita en [aistudio.google.com/apikey](https://aistudio.google.com/apikey). No necesita tarjeta ni tu suscripción Gemini. Ten en cuenta que en la capa gratuita **Google puede usar el contenido para mejorar sus productos**; si no te convence, activa la facturación en ese proyecto de Google Cloud (el coste por nota de voz es de céntimos) y deja de aplicarse.

### 3. Telegram

1. Habla con [@BotFather](https://t.me/BotFather) → `/newbot` → apunta el **token** y el **nombre de usuario** del bot.
2. Tras desplegar (paso 5), ejecuta `pnpm run telegram:setup` para registrar el webhook y los comandos.

### 4. Claude (opcional)

Crea una API key en [platform.claude.com](https://platform.claude.com). Sin ella el agente funciona igual, sólo con mensajes por reglas. Con ella usa **Claude Opus 5.5** con esfuerzo bajo, unas pocas llamadas a la semana (céntimos al mes). Si el modelo rechazara una petición, la API la reintenta automáticamente con otro modelo (`fallbacks: "default"`).

### 5. Vercel

1. Importa el repositorio en Vercel (detecta Vite y la carpeta `api/` solo).
2. **Settings → Environment Variables**: instala la integración de **Supabase** (crea `SUPABASE_*` y `NEXT_PUBLIC_SUPABASE_*`) y añade el resto de [`.env.example`](.env.example). Las `VITE_*` y `NEXT_PUBLIC_*` son públicas (van al navegador, ver `envPrefix` en `vite.config.ts`); el resto son secretas. Para desarrollo local, `npx vercel env pull .env.local` las descarga.
3. Despliega. El cron de `vercel.json` llama a `/api/agent` cada día a las 07:00 UTC (08:00 en invierno y 09:00 en verano en España). En el plan Hobby, Vercel puede ejecutarlo en cualquier momento dentro de esa hora.
4. Copia `.env.example` a `.env.local` con tus valores y ejecuta `pnpm run telegram:setup`.

### 6. En la app

**Ajustes → Cuenta**: inicia sesión con tu email (lo que ya tengas en el dispositivo se sube a tu cuenta). Después, **Conectar Telegram** y **Crear enlace de calendario**.

Para probar el agente sin esperar al cron:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" "https://tu-app.vercel.app/api/agent?dry=1"   # sólo muestra qué enviaría
curl -H "Authorization: Bearer $CRON_SECRET" "https://tu-app.vercel.app/api/agent"         # envía de verdad
```

## Desarrollo

```bash
pnpm install
pnpm run dev            # sólo la web (sin /api): http://localhost:5173
npx vercel dev         # web + funciones /api, con las variables de .env.local
```

| Script | Qué hace |
| --- | --- |
| `pnpm run dev` | Servidor de desarrollo de la web |
| `pnpm run build` | Comprueba tipos (web y servidor) y genera `dist/` |
| `pnpm run check` | Tipos + lint + tests |
| `pnpm test` | Tests (dominio, reglas del agente, calendario, sincronización) |
| `pnpm run telegram:setup` | Registra el webhook del bot (lee `.env.local`) |
| `pnpm run icons` | Regenera los iconos a partir de `public/favicon.svg` |

## Estructura

```
api/                        Funciones de Vercel (una por endpoint, finas: validan y delegan)
├── transcribe.ts           POST audio → { transcript, title, description }   (requiere sesión)
├── telegram.ts             Webhook del bot (firmado con TELEGRAM_WEBHOOK_SECRET)
├── agent.ts                Cron diario del agente (firmado con CRON_SECRET)
└── calendar.ts             Feed iCal privado (?token=…)
server/                     Lógica de servidor
├── agent/rules.ts          ⬅ Reglas del agente: función pura, aquí se añaden avisos nuevos
├── agent/run.ts            Orquesta: datos → reglas → Claude → Telegram → registro
├── ai.ts                   Textos con Claude (opcional)
├── transcription.ts        Voz → texto con Gemini
├── bot.ts                  Comandos y mensajes del bot
├── calendar.ts             Generador iCalendar
├── repo.ts                 Consultas a Supabase (siempre filtradas por usuario)
├── telegram.ts, supabase.ts, env.ts, http.ts, time.ts
supabase/migrations/        Esquema SQL con Row Level Security
src/
├── domain/                 ⬅ Lógica de negocio pura, compartida con el servidor
├── data/rows.ts            Conversión modelo ↔ filas de Supabase
├── services/               supabase.ts, auth.ts, sync.ts, profile.ts, api.ts
├── store/                  appStore (datos + acciones), sessionStore (sesión y estado de sync)
├── features/
│   ├── ideas/              Lista, captura (texto y voz), filtros, tarjetas
│   ├── idea-detail/        Modal de detalle
│   ├── week/               Agenda semanal
│   └── settings/           Cuenta, Telegram, calendario, ajustes y copias
├── components/             UI reutilizable y layout
└── lib/                    Utilidades (fechas, formato, ids, grabadora)
```

### Reglas de la arquitectura

- **`src/domain/` no importa React, el store ni el DOM**, y usa imports relativos con extensión `.js` para poder ejecutarse también en las funciones de Node.
- **Los componentes sólo cambian datos con `actions`** del store; la sincronización observa el store, así que una acción nueva se sincroniza sola.
- **Lo derivado no se guarda**: puntuación, veredicto y plan semanal se calculan de ideas + ajustes, en el navegador y en el servidor.
- **Todo dato que entra se valida** con los esquemas de `domain/schema.ts`.
- **El servidor usa la clave secreta de Supabase sólo con un `user_id` verificado** (token de sesión, código de vinculación de Telegram o token del calendario).

## Logs y monitorización

### Qué se registra
Cada petición a `/api` deja una línea resumen y los eventos importantes por el camino, todos con el mismo `requestId`:

```
INFO telegram.update {"requestId":"cdg1::abc","route":"/api/telegram","type":"voice"}
INFO transcribe.gemini {"requestId":"cdg1::abc","userId":"…","bytes":48211,"durationMs":2140,…}
INFO telegram.idea_created {"requestId":"cdg1::abc","source":"voice","ideaId":"…"}
INFO request {"requestId":"cdg1::abc","method":"POST","path":"/api/telegram","status":200,"durationMs":3410}
```

| Evento | Cuándo |
| --- | --- |
| `request` | Una por petición: ruta, estado, duración y usuario (WARN si es 4xx, ERROR si es 5xx) |
| `request.crashed` / `request.failed` | Error inesperado, con la pila |
| `agent.start`, `agent.user_done`, `agent.run` | Ejecución diaria del agente: avisos por tipo, enviados y errores |
| `ai.done`, `ai.refused`, `ai.api_error` | Llamadas a Claude: modelo, tokens y duración |
| `transcribe.gemini`, `transcribe.done`, `transcribe.gemini_failed` | Transcripciones: formato, tamaño, tokens y duración |
| `telegram.update`, `telegram.command`, `telegram.idea_created`, `telegram.linked`, `telegram.api_error` | Actividad del bot |
| `calendar.served`, `calendar.unknown_token` | Lecturas del calendario |
| `client.error` | Errores de la app en el navegador o el móvil, con pila, ruta y versión |
| `health.degraded` | `/api/health` detecta algo mal configurado |

**Privacidad:** nunca se registran el contenido de las ideas (títulos, descripciones, notas), las transcripciones, los emails ni las credenciales. `server/log.ts` los oculta aunque se cuelen por error (`[redacted]`). La query de las URLs no se registra porque el calendario lleva su token en ella.

### Dónde verlos
1. **Vercel → proyecto → Logs**: filtra por *Level* (Warning, Error), *Route* (`/api/agent`…) o *Status Code*, o busca texto: `ERROR`, `agent.run`, `client.error` o un `requestId`. Cada respuesta de `/api` lleva la cabecera `X-Request-Id` para encontrar sus líneas.
2. **Vercel → Observability**: tasa de errores y duración de cada función.
3. **Supabase → tabla `server_logs`**: el plan Hobby de Vercel sólo conserva **1 hora** de logs, así que los avisos, errores y eventos clave (`agent.run`, `telegram.linked`, errores del móvil de usuarios con sesión) se guardan también aquí durante **30 días** (el agente borra los antiguos). Consultas útiles en el SQL Editor:

```sql
-- Errores de los últimos 7 días
select created_at, event, route, data->'err'->>'message' as error, request_id
from server_logs where level = 'error' and created_at > now() - interval '7 days'
order by created_at desc;

-- Historial del agente
select created_at, data->>'sent' as enviados, data->>'errors' as errores, data->>'durationMs' as ms
from server_logs where event = 'agent.run' order by created_at desc limit 30;
```

4. **Desde la terminal**: `npx vercel logs --environment production --query 'level:error' --since 1h`.

### Estado del servicio
`GET /api/health` responde `{ ok: true }` sin credenciales. Con `Authorization: Bearer <CRON_SECRET>` comprueba también la base de datos y qué integraciones están configuradas, sin mostrar ningún valor:

```powershell
curl.exe -H "Authorization: Bearer TU_CRON_SECRET" https://tu-app.vercel.app/api/health
```

Para más detalle temporal, añade `LOG_LEVEL=debug` en Vercel y redespliega.

## Seguridad

- Row Level Security en todas las tablas; el usuario sólo puede modificar algunas columnas de su perfil (no puede, por ejemplo, apuntar los avisos a otro chat de Telegram).
- Los secretos (Supabase, Gemini, Claude, Telegram) sólo existen en Vercel; la app sólo recibe la clave publicable.
- Webhook de Telegram y cron verificados con secretos comparados en tiempo constante.
- Enlaces de Telegram de un solo uso que caducan a los 15 minutos; token de calendario largo y regenerable.
- CSP estricta, micrófono permitido sólo para la propia app, sin terceros en el navegador salvo Supabase.

## Cómo añadir funcionalidades

**Un aviso nuevo del agente**: añade una regla en `server/agent/rules.ts` con una `key` única (la clave evita repetirlo) y un test en `server/__tests__/rules.test.ts`.

**Un campo nuevo en las ideas**:
1. `Idea` en `domain/types.ts` y su validación en `IdeaSchema` (`domain/schema.ts`) con `.catch(valorPorDefecto)`.
2. Valor inicial en `createIdea` (`domain/ideas.ts`).
3. Columna en una migración nueva de `supabase/migrations/` y su conversión en `src/data/rows.ts`.
4. Edición en `features/idea-detail/IdeaDetail.tsx` con `patch({ campo })`.

**Una pantalla nueva**: créala en `features/`, añade la ruta en `app/router.ts` y regístrala en `VIEWS` (`app/App.tsx`) y `TABS` (`components/layout/AppHeader.tsx`).

## Datos y copias

Con sesión iniciada, tus datos viven en Supabase y en cada dispositivo (para funcionar sin conexión). Las ideas borradas se marcan con `deleted_at` en lugar de eliminarse, para que un móvil sin conexión no pise cambios de otro dispositivo. En **Ajustes → Tus datos** puedes descargar o importar una copia `.json` (también las del prototipo HTML).
