/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL del proyecto de Supabase (la crea la integración de Supabase en Vercel). Sin ella, modo sólo local. */
  readonly NEXT_PUBLIC_SUPABASE_URL?: string;
  /** Clave publicable (sb_publishable_…). Es pública por diseño: la seguridad la da RLS. */
  readonly NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string;
  /** Nombre de usuario del bot de Telegram, sin @. */
  readonly VITE_TELEGRAM_BOT_USERNAME?: string;
}

/** Commit corto del despliegue (lo inyecta vite.config.ts). */
declare const __APP_RELEASE__: string;

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
