/**
 * Small cached helpers around @hebcal/core used by the knowledge matchers.
 * Everything here uses the Israel schedule (il: true), like the rest of the app.
 */
import { HDate, HebrewCalendar, getHolidaysOnDate } from '@hebcal/core';

const holidayCache = new Map<number, string[]>();
const parashaCache = new Map<number, string | null>();

function addDays(hdate: HDate, days: number): HDate {
  return new HDate(hdate.abs() + days);
}

export { addDays as hdateAddDays };

/** Hebcal event descriptions (English) for a Hebrew date, Israel schedule. Cached. */
export function getHolidayDescriptions(hdate: HDate): string[] {
  const key = hdate.abs();
  const cached = holidayCache.get(key);
  if (cached) {
    return cached;
  }

  const events = getHolidaysOnDate(hdate, true) ?? [];
  const descriptions = events.map((event) =>
    typeof event.getDesc === 'function' ? event.getDesc() : String(event.desc ?? ''),
  );
  holidayCache.set(key, descriptions);
  return descriptions;
}

export function hasHolidayDescription(hdate: HDate, label: string): boolean {
  return getHolidayDescriptions(hdate).some((desc) => desc.includes(label));
}

/** True on each day of Rosh Chodesh (1 and/or 30). Rosh Hashana is never Rosh Chodesh. */
export function isRoshChodeshDay(hdate: HDate): boolean {
  return getHolidayDescriptions(hdate).some((desc) => desc.startsWith('Rosh Chodesh'));
}

/** Parasha name (hebcal spelling, e.g. "Shemot") read on the given Shabbat, Israel schedule. */
export function getShabbatParasha(shabbat: HDate): string | null {
  const key = shabbat.abs();
  if (parashaCache.has(key)) {
    return parashaCache.get(key) ?? null;
  }

  let parasha: string | null = null;
  const events = HebrewCalendar.calendar({
    start: shabbat.greg(),
    end: shabbat.greg(),
    il: true,
    sedrot: true,
  });
  for (const event of events) {
    const desc = event.getDesc?.() ?? '';
    if (desc.startsWith('Parashat ')) {
      parasha = desc.replace('Parashat ', '').trim();
      break;
    }
  }

  parashaCache.set(key, parasha);
  return parasha;
}

/** Saturday of the current week (on/after the date). Sunday..Saturday -> that Saturday. */
export function getWeekShabbat(hdate: HDate): HDate {
  return addDays(hdate, 6 - hdate.getDay());
}

/** For a Friday or Saturday returns that weekend's Shabbat, otherwise null. */
export function getShabbatForWeekendDay(hdate: HDate): HDate | null {
  const dow = hdate.getDay();
  if (dow === 5) {
    return addDays(hdate, 1);
  }
  if (dow === 6) {
    return hdate;
  }
  return null;
}

/** Hebcal Chanukah candle-lighting evening number (1..8) dated on the day the candles are lit. */
export function getChanukahCandleNight(hdate: HDate): number | null {
  for (const desc of getHolidayDescriptions(hdate)) {
    const match = desc.match(/^Chanukah: (\d) Candles?$/);
    if (match) {
      return Number.parseInt(match[1], 10);
    }
  }
  return null;
}

/** Day of Chanukah (1..8), or null when it is not a Chanukah day. */
export function getChanukahDay(hdate: HDate): number | null {
  const descriptions = getHolidayDescriptions(hdate);
  if (descriptions.includes('Chanukah: 8th Day')) {
    return 8;
  }
  const night = getChanukahCandleNight(hdate);
  return night !== null && night >= 2 ? night - 1 : null;
}

export function adarName(year: number): string {
  return HDate.isLeapYear(year) ? 'Adar II' : 'Adar';
}

/**
 * The day on which a fixed-date fast is actually observed in the given Hebrew year
 * (Shabbat deferral / advancement, Israel rules).
 */
export function getObservedFastDate(
  fast: 'gedaliah' | 'tammuz17' | 'av9' | 'esther' | 'bechorot',
  year: number,
): HDate {
  let base: HDate;
  switch (fast) {
    case 'gedaliah':
      base = new HDate(3, 'Tishrei', year);
      break;
    case 'tammuz17':
      base = new HDate(17, 'Tamuz', year);
      break;
    case 'av9':
      base = new HDate(9, 'Av', year);
      break;
    case 'esther':
      base = new HDate(13, adarName(year), year);
      break;
    case 'bechorot':
      base = new HDate(14, 'Nisan', year);
      break;
  }

  if (base.getDay() !== 6) {
    return base;
  }
  return fast === 'esther' || fast === 'bechorot' ? addDays(base, -2) : addDays(base, 1);
}
