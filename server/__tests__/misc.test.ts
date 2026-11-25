import { describe, expect, it } from 'vitest';
import { createIdea } from '../../src/domain/ideas';
import { ideaToRow, rowToIdea } from '../../src/data/rows';
import { splitIdeaText } from '../bot';
import { normalizeAudioMime } from '../transcription';
import { zonedNow } from '../time';

describe('splitIdeaText', () => {
  it('usa la primera línea como título y el resto como descripción', () => {
    expect(splitIdeaText('App de recetas\nPara gente con prisa')).toEqual({
      title: 'App de recetas',
      description: 'Para gente con prisa',
    });
  });

  it('acorta los títulos muy largos y guarda el texto completo', () => {
    const long = 'palabra '.repeat(30).trim();
    const { title, description } = splitIdeaText(long);
    expect(title.length).toBeLessThanOrEqual(91);
    expect(title.endsWith('…')).toBe(true);
    expect(description).toBe(long);
  });
});

describe('normalizeAudioMime', () => {
  it('acepta lo que graban Chrome, Safari y Telegram', () => {
    expect(normalizeAudioMime('audio/webm;codecs=opus')).toBe('audio/webm');
    expect(normalizeAudioMime('audio/mp4')).toBe('audio/m4a');
    expect(normalizeAudioMime('audio/ogg')).toBe('audio/ogg');
  });

  it('rechaza tipos que no son audio', () => {
    expect(normalizeAudioMime('application/json')).toBeNull();
  });
});

describe('zonedNow', () => {
  it('devuelve la hora de pared de la zona indicada', () => {
    const d = zonedNow('Europe/Madrid', new Date(Date.UTC(2026, 10, 25, 7, 0)));
    expect([d.getDate(), d.getHours()]).toEqual([25, 8]);
  });

  it('no falla con una zona inválida', () => {
    expect(zonedNow('No/Existe', new Date()).getTime()).not.toBeNaN();
  });
});

describe('filas de Supabase', () => {
  it('ida y vuelta sin perder datos', () => {
    const idea = { ...createIdea('Hola', [], { description: 'Mundo' }), stillAlive: true, priority: 3 };
    const back = rowToIdea(ideaToRow(idea, 'user-1'));
    expect(back).toEqual({ ...idea, isSample: undefined });
  });
});
