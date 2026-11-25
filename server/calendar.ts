import { REVIEW_BLOCK_ID } from '../src/domain/constants.js';
import { buildWeeklyPlan } from '../src/domain/planner.js';
import type { Idea, Settings } from '../src/domain/types.js';
import { addDays, startOfWeek, toDateKey } from '../src/lib/dates.js';

/**
 * Feed iCalendar (RFC 5545) con los bloques de esta semana y la siguiente.
 * Se suscribe una vez desde Google Calendar o Apple Calendar y se actualiza solo.
 */

interface CalendarInput {
  ideas: Idea[];
  settings: Settings;
  /** Fecha local del usuario (ver zonedNow). */
  now: Date;
  /** Instante real, para DTSTAMP. */
  stamp: Date;
  timeZone: string;
  appUrl: string;
  weeks?: number;
}

const pad = (n: number) => String(n).padStart(2, '0');

function localStamp(d: Date): string {
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
}

function utcStamp(d: Date): string {
  return d
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
}

export function escapeText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Pliega líneas a 75 octetos como exige el estándar. */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const out: string[] = [];
  let current = '';
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > (out.length ? 74 : 75)) {
      out.push(current);
      current = '';
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  out.push(current);
  return out.join('\r\n ');
}

export function buildCalendar({
  ideas,
  settings,
  now,
  stamp,
  timeZone,
  appUrl,
  weeks = 2,
}: CalendarInput): string {
  const plan = buildWeeklyPlan(ideas, settings);
  const [hh = 19, mm = 0] = settings.blockStartTime.split(':').map(Number);
  const byId = new Map(ideas.map((i) => [i.id, i]));
  const tz = escapeText(timeZone);

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Wildly//Organizador de ideas//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Wildly',
    `X-WR-TIMEZONE:${tz}`,
    'REFRESH-INTERVAL;VALUE=DURATION:PT6H',
    'X-PUBLISHED-TTL:PT6H',
  ];

  for (let week = 0; week < weeks; week++) {
    const monday = startOfWeek(week, now);
    const weekKey = toDateKey(monday);
    for (let day = 0; day < 7; day++) {
      const date = addDays(monday, day);
      let cursor = new Date(date.getFullYear(), date.getMonth(), date.getDate(), hh, mm);
      const blocks = [
        ...(plan.review.day === day && plan.review.slots > 0
          ? [{ ideaId: REVIEW_BLOCK_ID, slots: plan.review.slots }]
          : []),
        ...plan.blocks.filter((b) => b.day === day),
      ];
      for (const block of blocks) {
        const idea = byId.get(block.ideaId);
        if (block.ideaId !== REVIEW_BLOCK_ID && !idea) continue;
        const end = new Date(cursor.getTime() + block.slots * 30 * 60_000);
        const summary = idea ? `Wildly · ${idea.title}` : 'Wildly · Revisión de ideas';
        const description = idea
          ? `${idea.firstStep ? `Primer paso: ${idea.firstStep}\n` : ''}${appUrl}/#/ideas/${idea.id}`
          : `Puntúa la bandeja y decide qué ideas siguen vivas.\n${appUrl}`;
        lines.push(
          'BEGIN:VEVENT',
          `UID:${weekKey}-${day}-${block.ideaId}@wildly`,
          `DTSTAMP:${utcStamp(stamp)}`,
          `DTSTART;TZID=${tz}:${localStamp(cursor)}`,
          `DTEND;TZID=${tz}:${localStamp(end)}`,
          `SUMMARY:${escapeText(summary)}`,
          `DESCRIPTION:${escapeText(description)}`,
          'TRANSP:OPAQUE',
          'BEGIN:VALARM',
          'ACTION:DISPLAY',
          `DESCRIPTION:${escapeText(summary)}`,
          'TRIGGER:-PT10M',
          'END:VALARM',
          'END:VEVENT',
        );
        cursor = end;
      }
    }
  }

  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}
