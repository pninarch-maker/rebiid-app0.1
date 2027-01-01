import { HDate } from '@hebcal/core';

import { isRoshChodeshDay } from '@/src/data/knowledge/hebcalDay';

/**
 * Months whose Erev Rosh Chodesh is omitted: the owner's existing list (winter months)
 * plus Tishrei (Erev Rosh Hashana) and Nisan. Needs confirmation by the office / a rabbi.
 */
const OMITTED_ROSH_CHODESH_MONTHS = new Set([
  'Tishrei',
  'Cheshvan',
  'Kislev',
  'Tevet',
  "Sh'vat",
  'Shevat',
  'Adar',
  'Adar I',
  'Adar II',
  'Nisan',
]);

function shift(hdate: HDate, days: number): HDate {
  return new HDate(hdate.abs() + days);
}

function isErevRoshChodeshDay(hdate: HDate): boolean {
  return isRoshChodeshDay(shift(hdate, 1)) && !isRoshChodeshDay(hdate);
}

export function isErevRoshChodesh(hdate: HDate, tomorrow: HDate): boolean {
  return isRoshChodeshDay(tomorrow) && !isRoshChodeshDay(hdate);
}

export function isErevRoshChodeshSivan(tomorrow: HDate): boolean {
  return tomorrow.getMonthName() === 'Sivan' && tomorrow.getDate() === 1;
}

/** The month whose Rosh Chodesh follows the given erev day. */
function roshChodeshMonthAfter(erev: HDate): string {
  const first = shift(erev, 1);
  return first.getDate() === 1 ? first.getMonthName() : shift(first, 1).getMonthName();
}

function isObservedYomKippurKatan(erev: HDate): boolean {
  return !OMITTED_ROSH_CHODESH_MONTHS.has(roshChodeshMonthAfter(erev));
}

/**
 * Yom Kippur Katan = Erev Rosh Chodesh (the 29th, or the day before the first day
 * of a two-day Rosh Chodesh). When that day is Friday or Shabbat it is observed on Thursday.
 */
export function isYomKippurKatanDay(hdate: HDate): boolean {
  const weekday = hdate.getDay();

  if (weekday <= 4 && isErevRoshChodeshDay(hdate) && isObservedYomKippurKatan(hdate)) {
    return true;
  }

  if (weekday === 4) {
    for (const offset of [1, 2]) {
      const erev = shift(hdate, offset);
      if (isErevRoshChodeshDay(erev) && isObservedYomKippurKatan(erev)) {
        return true;
      }
    }
  }

  return false;
}
