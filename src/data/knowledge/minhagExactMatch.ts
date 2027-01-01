import { HDate } from '@hebcal/core';

import { hdateAddDays } from './hebcalDay';
import {
  hebrewMonthLabelToEnglish,
  hdateMatchesEnglishMonth,
  normalizeEnglishMonthName,
  parseDayExpression,
} from './hebrewDate';
import type { KnowledgeRecord } from './matchRecords';

const HEBREW_MONTHS_IN_TEXT = [
  'מרחשוון',
  'חשוון',
  'חשון',
  'אדר א׳',
  'אדר א',
  'אדר ב׳',
  'אדר ב',
  'תשרי',
  'כסלו',
  'טבת',
  'שבט',
  'אדר',
  'ניסן',
  'אייר',
  'סיוון',
  'תמוז',
  'אב',
  'אלול',
] as const;

type ParsedExactPoint =
  | { kind: 'monthDay'; monthLabel: string; day: number; nightAndDay: boolean }
  | { kind: 'anyDayInMonth'; monthLabel: string }
  | { kind: 'lagBaomerShavuot' };

function normalizeExpression(expression: string): string {
  return expression.trim().replace(/\s+/g, ' ');
}

function stripTimingPrefix(expression: string): { timing: string; body: string } {
  const trimmed = normalizeExpression(expression);
  const match = trimmed.match(/^(ליל|ערב|מוצאי|בוקר|מוסף)\s+(.+)$/u);
  if (match) {
    return { timing: match[1], body: match[2].replace(/\s+לפני השקיעה$/u, '').trim() };
  }
  return { timing: '', body: trimmed.replace(/\s+לפני השקיעה$/u, '').trim() };
}

function extractMonthLabel(text: string): string | null {
  for (const month of HEBREW_MONTHS_IN_TEXT) {
    if (text.endsWith(` ${month}`) || text === month) {
      return month;
    }
    if (text.endsWith(month)) {
      const prefix = text.slice(0, text.length - month.length).trim();
      if (prefix.length > 0) {
        return month;
      }
    }
  }
  return null;
}

function parseMonthDayBody(
  rawBody: string,
  recordMonth: string,
  nightAndDay: boolean,
): ParsedExactPoint | null {
  const body = rawBody.replace(/^ויום\s+/u, '').trim();

  if (body === 'במהלך החודש') {
    if (recordMonth && recordMonth !== 'כל השנה') {
      return { kind: 'anyDayInMonth', monthLabel: recordMonth };
    }
    return null;
  }

  if (body === 'ל״ג בעומר / שבועות') {
    return { kind: 'lagBaomerShavuot' };
  }

  const monthLabel = extractMonthLabel(body);
  if (monthLabel) {
    const dayPart = body.slice(0, body.length - monthLabel.length).trim();
    const day = parseDayExpression(dayPart)[0];
    if (day !== undefined) {
      return { kind: 'monthDay', monthLabel, day, nightAndDay };
    }
  }

  if (recordMonth && recordMonth !== 'כל השנה') {
    const day = parseDayExpression(body)[0];
    if (day !== undefined) {
      return { kind: 'monthDay', monthLabel: recordMonth, day, nightAndDay };
    }
  }

  return null;
}

function parseExactPoint(expression: string, recordMonth: string): ParsedExactPoint | null {
  const normalized = normalizeExpression(expression);
  const nightAndDay = /^ליל ויום\s/u.test(normalized);
  const { body } = stripTimingPrefix(normalized);
  if (!body) {
    return null;
  }

  if (body.startsWith('עד ')) {
    return parseMonthDayBody(body.replace(/^עד\s+/u, ''), recordMonth, nightAndDay);
  }

  if (body.includes('–') || (body.includes('-') && !body.includes('לפני'))) {
    return null;
  }

  return parseMonthDayBody(body, recordMonth, nightAndDay);
}

function isErevDisplayRule(rule: string, timing: string): boolean {
  const trimmedRule = rule.trim();
  return trimmedRule.startsWith('ערב') || trimmedRule.startsWith('ליל ') || timing === 'ליל' || timing === 'ערב';
}

/** Resolves a month/day in a Hebrew year; null when the month does not exist that year. */
function resolveMonthDay(monthLabel: string, day: number, year: number): HDate | null {
  const englishMonth = hebrewMonthLabelToEnglish(monthLabel);
  if (!englishMonth) {
    return null;
  }

  const normalizedMonth = normalizeEnglishMonthName(englishMonth);
  if ((normalizedMonth === 'Adar I' || normalizedMonth === 'Adar II') && !HDate.isLeapYear(year)) {
    // Adar I / Adar II exist only in leap years.
    return null;
  }

  const first = new HDate(1, normalizedMonth, year);
  return new HDate(Math.min(day, first.daysInMonth()), normalizedMonth, year);
}

/** Display window [start, end] (inclusive HDates) for one parsed point in a given Hebrew year. */
function pointDisplayWindow(
  point: ParsedExactPoint,
  year: number,
  shiftBack: boolean,
): [HDate, HDate] | null {
  if (point.kind !== 'monthDay') {
    return null;
  }

  const base = resolveMonthDay(point.monthLabel, point.day, year);
  if (!base) {
    return null;
  }

  if (point.nightAndDay) {
    return [hdateAddDays(base, -1), base];
  }

  const shifted = shiftBack ? hdateAddDays(base, -1) : base;
  return [shifted, shifted];
}

function containsDay(window: [HDate, HDate] | null, hdate: HDate): boolean {
  return window !== null && hdate.abs() >= window[0].abs() && hdate.abs() <= window[1].abs();
}

/** A point matches when the date is inside its display window in a nearby Hebrew year. */
function pointMatchesDate(point: ParsedExactPoint, hdate: HDate, shiftBack: boolean): boolean {
  const year = hdate.getFullYear();
  for (const candidateYear of [year - 1, year, year + 1]) {
    if (containsDay(pointDisplayWindow(point, candidateYear, shiftBack), hdate)) {
      return true;
    }
  }
  return false;
}

function expressionMatchesDate(
  expression: string,
  hdate: HDate,
  recordMonth: string,
  rule: string,
): boolean {
  const { timing, body } = stripTimingPrefix(expression);
  if (!body || body.startsWith('עד ')) {
    return false;
  }

  const point = parseExactPoint(expression, recordMonth);
  if (!point) {
    return false;
  }

  if (point.kind === 'anyDayInMonth') {
    const englishMonth = hebrewMonthLabelToEnglish(point.monthLabel);
    return englishMonth !== null && hdateMatchesEnglishMonth(hdate, englishMonth);
  }

  if (point.kind === 'lagBaomerShavuot') {
    return (
      (hdate.getMonthName() === 'Iyyar' && hdate.getDate() === 18) ||
      (hdate.getMonthName() === 'Sivan' && hdate.getDate() === 6)
    );
  }

  return pointMatchesDate(point, hdate, isErevDisplayRule(rule, timing));
}

function rangeMatchesDate(
  startExpression: string,
  endExpression: string,
  hdate: HDate,
  recordMonth: string,
  rule: string,
): boolean {
  const startTiming = stripTimingPrefix(startExpression).timing;
  const endTiming = stripTimingPrefix(endExpression).timing;
  const startPoint = parseExactPoint(startExpression, recordMonth);
  const endPoint = parseExactPoint(endExpression, recordMonth);

  if (startPoint?.kind === 'monthDay' && endPoint?.kind === 'monthDay') {
    const startShift = isErevDisplayRule(rule, startTiming);
    const endShift = isErevDisplayRule(rule, endTiming);
    const year = hdate.getFullYear();

    // A range can start in the previous Hebrew year (Elul -> Tishrei) or end in the next one.
    for (const startYear of [year - 1, year, year + 1]) {
      const startWindow = pointDisplayWindow(startPoint, startYear, startShift);
      if (!startWindow) {
        continue;
      }

      let endWindow = pointDisplayWindow(endPoint, startYear, endShift);
      if (endWindow && endWindow[1].abs() < startWindow[0].abs()) {
        endWindow = pointDisplayWindow(endPoint, startYear + 1, endShift);
      }
      if (!endWindow) {
        continue;
      }

      if (hdate.abs() >= startWindow[0].abs() && hdate.abs() <= endWindow[1].abs()) {
        return true;
      }
    }
    return false;
  }

  return (
    expressionMatchesDate(startExpression, hdate, recordMonth, rule) ||
    expressionMatchesDate(endExpression, hdate, recordMonth, rule)
  );
}

export function minhagRecordKey(record: KnowledgeRecord): string {
  return [
    record['שם קצר'],
    record['חודש'],
    record['תאריך / כלל'],
    record['תאריך מדויק 1'],
    record['פרט קצר'],
  ].join('|');
}

export function dedupeMinhagRecords(records: KnowledgeRecord[]): KnowledgeRecord[] {
  const seen = new Set<string>();
  const result: KnowledgeRecord[] = [];

  for (const record of records) {
    const key = minhagRecordKey(record);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(record);
  }

  return result;
}

export function matchesMinhagExactDateRecord(
  record: KnowledgeRecord,
  _date: Date,
  hdate: HDate,
): boolean {
  const recordMonth = record['חודש']?.trim() ?? '';
  const rule = record['תאריך / כלל']?.trim() ?? '';
  const exact1 = record['תאריך מדויק 1']?.trim() ?? '';
  const exact2 = record['תאריך מדויק 2 / סיום']?.trim() ?? '';

  if (!exact1) {
    return false;
  }

  if (exact2 && rangeMatchesDate(exact1, exact2, hdate, recordMonth, rule)) {
    return true;
  }

  if (expressionMatchesDate(exact1, hdate, recordMonth, rule)) {
    return true;
  }

  return Boolean(exact2) && expressionMatchesDate(exact2, hdate, recordMonth, rule);
}

export function isMinhagExactDateRecord(record: KnowledgeRecord): boolean {
  return Boolean(record['תאריך מדויק 1']?.trim());
}
