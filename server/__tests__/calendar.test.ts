import { describe, expect, it } from 'vitest';
import { createIdea } from '../../src/domain/ideas';
import { createDefaultSettings } from '../../src/domain/settings';
import { buildCalendar, escapeText, foldLine } from '../calendar';

describe('buildCalendar', () => {
  const settings = { ...createDefaultSettings(), blockStartTime: '19:30' };
  const project = {
    ...createIdea('Curso, de fotos; móvil', []),
    status: 'project' as const,
    firstStep: 'Escribir el índice',
  };
  const ics = buildCalendar({
    ideas: [project],
    settings,
    now: new Date(2026, 10, 25, 8),
    stamp: new Date(Date.UTC(2026, 10, 25, 7)),
    timeZone: 'Europe/Madrid',
    appUrl: 'https://wildly.example',
  });

  it('genera un VCALENDAR válido con líneas CRLF', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.trimEnd().endsWith('END:VCALENDAR')).toBe(true);
  });

  it('coloca los bloques desde la hora de inicio, con zona horaria', () => {
    expect(ics).toContain('DTSTART;TZID=Europe/Madrid:20261123T193000');
    expect(ics).toContain('SUMMARY:Wildly · Curso\\, de fotos\\; móvil');
  });

  it('incluye la revisión semanal y un aviso previo', () => {
    expect(ics).toContain('Revisión de ideas');
    expect(ics).toContain('TRIGGER:-PT10M');
  });

  it('cubre esta semana y la siguiente', () => {
    expect(ics).toContain('UID:2026-11-30-');
  });
});

describe('utilidades iCal', () => {
  it('escapa los caracteres especiales', () => {
    expect(escapeText('a,b;c\nd\\e')).toBe('a\\,b\\;c\\nd\\\\e');
  });

  it('pliega las líneas largas sin pasar de 75 octetos', () => {
    const folded = foldLine(`DESCRIPTION:${'ñ'.repeat(100)}`);
    for (const line of folded.split('\r\n')) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
  });
});
