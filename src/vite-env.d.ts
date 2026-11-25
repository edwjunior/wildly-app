/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL del proyecto de Supabase. Sin ella la app funciona sólo en local. */
  readonly VITE_SUPABASE_URL?: string;
  /** Clave publicable (sb_publishable_…). Es pública por diseño: la seguridad la da RLS. */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  /** Nombre de usuario del bot de Telegram, sin @. */
  readonly VITE_TELEGRAM_BOT_USERNAME?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
