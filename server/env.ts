import { HttpError } from './http.js';

/**
 * Variables de entorno del servidor. Se leen bajo demanda para que una función
 * que no necesita, p. ej., Telegram no falle si esa integración no está configurada.
 */
function required(name: string, ...fallbacks: string[]): string {
  for (const key of [name, ...fallbacks]) {
    const value = process.env[key];
    if (value) return value;
  }
  throw new HttpError(503, `Falta configurar la variable de entorno ${name}.`);
}

export const env = {
  // Las crea la integración de Supabase en Vercel.
  supabaseUrl: () => required('SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL'),
  supabaseSecretKey: () => required('SUPABASE_SECRET_KEY'),
  supabaseConfigured: () =>
    Boolean(
      (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL) && process.env.SUPABASE_SECRET_KEY,
    ),
  geminiApiKey: () => required('GEMINI_API_KEY'),
  /**
   * Modelos de transcripción por orden de preferencia (separados por comas). Si uno está
   * saturado o sin cuota, se prueba el siguiente. Todos tienen capa gratuita.
   */
  geminiModels: () =>
    (process.env.GEMINI_MODEL || 'gemini-3.8-flash,gemini-3.6-flash,gemini-3.1-flash-lite')
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean),
  /** Opcional: sin clave, el agente funciona sólo con reglas. */
  anthropicApiKey: () => process.env.ANTHROPIC_API_KEY || null,
  telegramBotToken: () => required('TELEGRAM_BOT_TOKEN'),
  telegramWebhookSecret: () => required('TELEGRAM_WEBHOOK_SECRET'),
  cronSecret: () => required('CRON_SECRET'),
  appUrl: () =>
    (process.env.APP_URL || `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? 'localhost'}`).replace(
      /\/$/,
      '',
    ),
};
