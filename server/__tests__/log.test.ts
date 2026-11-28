import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpError, json, route } from '../http';
import { createLogger, log, redact, setLogSink, type PersistedLog } from '../log';

let out: string[] = [];
let persisted: PersistedLog[] = [];

beforeEach(() => {
  out = [];
  persisted = [];
  vi.spyOn(console, 'log').mockImplementation((line: string) => void out.push(line));
  vi.spyOn(console, 'error').mockImplementation((line: string) => void out.push(line));
  setLogSink(async (entry) => void persisted.push(entry));
});

afterEach(() => {
  vi.restoreAllMocks();
  setLogSink(null);
  delete process.env.LOG_LEVEL;
});

describe('redact', () => {
  it('oculta credenciales y contenido personal, también anidados', () => {
    expect(
      redact({
        ideaId: 'abc',
        title: 'Mi idea secreta',
        nested: { apiKey: 'x', token: 'y', transcript: 'hola' },
        contentType: 'audio/webm',
        context: { source: 'sync' },
      }),
    ).toEqual({
      ideaId: 'abc',
      title: '[redacted]',
      nested: { apiKey: '[redacted]', token: '[redacted]', transcript: '[redacted]' },
      contentType: 'audio/webm',
      context: { source: 'sync' },
    });
  });

  it('acorta textos muy largos', () => {
    expect((redact('x'.repeat(2000)) as string).length).toBeLessThan(600);
  });
});

describe('Logger', () => {
  it('escribe una línea legible con nivel, evento y campos JSON', () => {
    createLogger({ requestId: 'r1', route: '/api/x' }).info('demo.done', { count: 2 });
    expect(out).toEqual(['INFO demo.done {"requestId":"r1","route":"/api/x","count":2}']);
  });

  it('serializa errores con nombre, mensaje y pila', () => {
    createLogger({}).error('demo.failed', { err: new Error('boom') });
    expect(out[0]).toMatch(/^ERROR demo.failed .*"message":"boom".*"stack"/);
  });

  it('respeta LOG_LEVEL', () => {
    process.env.LOG_LEVEL = 'warn';
    const logger = createLogger({});
    logger.info('oculto');
    logger.warn('visible');
    expect(out).toHaveLength(1);
  });

  it('guarda en el almacenamiento los avisos, errores y eventos marcados', async () => {
    const logger = createLogger({ requestId: 'r2', route: '/api/y' });
    logger.info('normal');
    logger.info('importante', { persist: true });
    logger.warn('aviso');
    logger.set({ userId: 'u1' });
    logger.error('fallo');
    await logger.flush();
    expect(persisted.map((p) => [p.event, p.level])).toEqual([
      ['importante', 'info'],
      ['aviso', 'warn'],
      ['fallo', 'error'],
    ]);
    expect(persisted[2]).toMatchObject({ requestId: 'r2', route: '/api/y', userId: 'u1' });
  });
});

describe('route', () => {
  it('añade X-Request-Id, registra el resumen y propaga el contexto a log.*', async () => {
    const handler = route('/api/demo', async () => {
      log.info('inside');
      return json({ ok: true });
    });
    const res = await handler(
      new Request('https://x/api/demo?token=secreto', { headers: { 'x-vercel-id': 'cdg1::abc' } }),
    );
    expect(res.headers.get('X-Request-Id')).toBe('cdg1::abc');
    expect(out[0]).toMatch(/^INFO inside .*"requestId":"cdg1::abc"/);
    expect(out[1]).toMatch(/^INFO request .*"path":"\/api\/demo".*"status":200/);
    expect(out.join('\n')).not.toContain('secreto');
  });

  it('convierte HttpError en JSON y lo registra como aviso', async () => {
    const res = await route('/api/demo', async () => {
      throw new HttpError(404, 'No está');
    })(new Request('https://x/api/demo'));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'No está' });
    expect(out[0]).toMatch(/^WARN request .*"status":404/);
  });

  it('no filtra los detalles de un fallo inesperado y registra la pila', async () => {
    const res = await route('/api/demo', async () => {
      throw new Error('detalle interno');
    })(new Request('https://x/api/demo'));
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain('detalle interno');
    expect(out[0]).toMatch(/^ERROR request.crashed .*detalle interno/);
  });
});
