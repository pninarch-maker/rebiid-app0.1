import { HDate } from '@hebcal/core';

import { getHolidayDescriptions, getShabbatForWeekendDay } from './hebcalDay';
import {
  getShabbatDate,
  isFriday,
  isShabbatMacharChodesh,
  isShabbatMevarchim,
  isShabbatRoshChodesh,
} from './hebrewDate';
import type { KnowledgeRecord } from './matchRecords';

export function getShabbatHolidayDescriptions(shabbat: HDate): string[] {
  return getHolidayDescriptions(shabbat);
}

export function isShabbatMinhagRecord(record: KnowledgeRecord): boolean {
  const type = record['סוג']?.trim() ?? '';
  const rule = record['תאריך / כלל']?.trim() ?? '';
  const name = record['שם קצר']?.trim() ?? '';
  const exact = record['תאריך מדויק 1']?.trim() ?? '';
  return (
    type.includes('שבת') ||
    rule.includes('שבת') ||
    name.includes('שבת') ||
    exact.includes('שבת') ||
    exact.includes('פרשת')
  );
}

/** Special Shabbatot identified by the English label hebcal puts on the Shabbat itself. */
const HEBCAL_SPECIAL_SHABBAT_LABELS: Record<string, string> = {
  'שבת שובה': 'Shabbat Shuva',
  'שבת שקלים': 'Shabbat Shekalim',
  'שבת זכור': 'Shabbat Zachor',
  'שבת פרה': 'Shabbat Parah',
  'שבת החודש': 'Shabbat HaChodesh',
  'שבת הגדול': 'Shabbat HaGadol',
  'שבת חזון': 'Shabbat Chazon',
  'שבת נחמו': 'Shabbat Nachamu',
  'שבת שירה': 'Shabbat Shirah',
};

function hasSpecialLabel(shabbat: HDate, label: string): boolean {
  return getHolidayDescriptions(shabbat).some((desc) => desc.startsWith(label));
}

/** First Shabbat after 21 Nisan (Israel: last day of Pesach). */
function isFirstShabbatAfterPesach(shabbat: HDate): boolean {
  const lastDay = new HDate(21, 'Nisan', shabbat.getFullYear());
  const daysAfter = shabbat.abs() - lastDay.abs();
  return daysAfter >= 1 && daysAfter <= 7;
}

/**
 * Predicate over a Shabbat (HDate) for records that describe a special Shabbat,
 * or null when the record is not one of those. Matching is by record name, then by rule.
 */
export function getShabbatPredicate(record: KnowledgeRecord): ((shabbat: HDate) => boolean) | null {
  const name = record['שם קצר']?.trim() ?? '';
  const rule = record['תאריך / כלל']?.trim() ?? '';

  if (name === 'שבת מברכים') {
    return isShabbatMevarchim;
  }
  if (name === 'שבת ראש חודש') {
    return isShabbatRoshChodesh;
  }
  if (name === 'מחר חודש') {
    return isShabbatMacharChodesh;
  }
  if (name === 'חלת מפתח') {
    return isFirstShabbatAfterPesach;
  }

  const label = HEBCAL_SPECIAL_SHABBAT_LABELS[name] ?? (rule === 'שבת שירה' ? 'Shabbat Shirah' : null);
  if (label) {
    return (shabbat) => hasSpecialLabel(shabbat, label);
  }

  return null;
}

/** Special Shabbat records show on the Friday before and on the Shabbat itself. */
export function matchesShabbatRecordOnDate(
  predicate: (shabbat: HDate) => boolean,
  hdate: HDate,
): boolean {
  const shabbat = getShabbatForWeekendDay(hdate);
  return shabbat !== null && predicate(shabbat);
}

export function matchesShabbatMinhagRecord(record: KnowledgeRecord, friday: Date): boolean {
  if (!isFriday(friday)) {
    return false;
  }

  const predicate = getShabbatPredicate(record);
  if (!predicate) {
    return false;
  }

  return predicate(new HDate(getShabbatDate(friday)));
}
