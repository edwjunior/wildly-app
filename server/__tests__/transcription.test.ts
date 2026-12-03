import { beforeEach, describe, expect, it, vi } from 'vitest';
import { withModelFallback } from '../transcription';

/** Error con la misma forma que ApiError de @google/genai. */
const apiError = (status: number) => Object.assign(new Error(`HTTP ${status}`), { status });

const noWait = { sleep: async () => undefined };

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('withModelFallback', () => {
  it('usa el primer modelo si responde', async () => {
    const call = vi.fn(async (model: string) => `ok:${model}`);
    const r = await withModelFallback(['a', 'b'], call, noWait);
    expect(r).toEqual({ result: 'ok:a', model: 'a', attempts: 1 });
  });

  it('con un 503 reintenta el mismo modelo una vez y después pasa al siguiente', async () => {
    const call = vi.fn(async (model: string) => {
      if (model === 'a') throw apiError(503);
      return 'ok';
    });
    const r = await withModelFallback(['a', 'b'], call, noWait);
    expect(call.mock.calls.map((c) => c[0])).toEqual(['a', 'a', 'b']);
    expect(r).toMatchObject({ model: 'b', attempts: 3 });
  });

  it('se recupera si el reintento del mismo modelo funciona', async () => {
    let first = true;
    const call = vi.fn(async () => {
      if (first) {
        first = false;
        throw apiError(503);
      }
      return 'ok';
    });
    expect(await withModelFallback(['a', 'b'], call, noWait)).toMatchObject({ model: 'a', attempts: 2 });
  });

  it('sin cuota (429) o modelo inexistente (404) salta al siguiente sin reintentar', async () => {
    const call = vi.fn(async (model: string) => {
      if (model === 'a') throw apiError(429);
      if (model === 'b') throw apiError(404);
      return 'ok';
    });
    const r = await withModelFallback(['a', 'b', 'c'], call, noWait);
    expect(call.mock.calls.map((c) => c[0])).toEqual(['a', 'b', 'c']);
    expect(r.model).toBe('c');
  });

  it('no reintenta errores de la petición (400)', async () => {
    const call = vi.fn(async () => {
      throw apiError(400);
    });
    await expect(withModelFallback(['a', 'b'], call, noWait)).rejects.toMatchObject({ status: 400 });
    expect(call).toHaveBeenCalledTimes(1);
  });

  it('si todos fallan, lanza el último error', async () => {
    const call = vi.fn(async () => {
      throw apiError(503);
    });
    await expect(withModelFallback(['a', 'b'], call, noWait)).rejects.toMatchObject({ status: 503 });
    expect(call).toHaveBeenCalledTimes(4);
  });

  it('respeta el tiempo máximo total', async () => {
    let t = 0;
    const call = vi.fn(async () => {
      t += 30_000;
      throw apiError(503);
    });
    await expect(
      withModelFallback(['a', 'b', 'c'], call, { ...noWait, now: () => t, maxTotalMs: 40_000 }),
    ).rejects.toMatchObject({ status: 503 });
    expect(call).toHaveBeenCalledTimes(2);
  });
});
