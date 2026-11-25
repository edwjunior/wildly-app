// Registra el webhook del bot y sus comandos. Ejecuta una vez tras desplegar:
//   npm run telegram:setup
// Lee TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET y APP_URL de .env.local.

const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_WEBHOOK_SECRET: secret, APP_URL: appUrl } = process.env;

if (!token || !secret || !appUrl) {
  console.error('Faltan TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET o APP_URL en .env.local');
  process.exit(1);
}

async function call(method, body) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!json.ok) throw new Error(`${method}: ${json.description}`);
  return json.result;
}

const url = `${appUrl.replace(/\/$/, '')}/api/telegram`;
await call('setWebhook', {
  url,
  secret_token: secret,
  allowed_updates: ['message', 'callback_query'],
  drop_pending_updates: true,
});
await call('setMyCommands', {
  commands: [
    { command: 'hoy', description: 'Bloques de hoy' },
    { command: 'semana', description: 'Reparto de horas de esta semana' },
    { command: 'ayuda', description: 'Qué puede hacer el bot' },
  ],
});
console.log(`Webhook registrado en ${url}`);
