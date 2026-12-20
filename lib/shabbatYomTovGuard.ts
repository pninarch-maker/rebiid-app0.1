import { HDate, HebrewCalendar, flags } from '@hebcal/core';

/**
 * No notification may be delivered during Shabbat or Yom Tov (the holiday itself).
 *
 * Sacred period of a Shabbat / Yom Tov day D:
 *   starts: candle lighting on the eve (the day before D, if that day is not itself sacred)
 *   ends:   nightfall (havdalah) of D (if the day after D is not itself sacred)
 * Consecutive sacred days (Shabbat + Yom Tov, two-day holidays) form one continuous period.
 *
 * The edges are exclusive on purpose, so the candle-lighting reminder (fires AT candle
 * lighting) and the havdalah reminder (fires AT nightfall) are still delivered.
 */

const EDGE_TOLERANCE_MS = 60 * 1000;
const END_OF_DAY_HOUR = 23;

function dateOnly(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function getJewishDay(date: Date) {
  // Lazy import avoids a circular dependency through JewishEngine → settings.
  const { JewishEngine } = require('@/src/engine/JewishEngine') as typeof import('@/src/engine/JewishEngine');
  return JewishEngine.getToday(date);
}

export function isShabbatOrYomTovDay(date: Date): boolean {
  const day = dateOnly(date);
  if (day.getDay() === 6) {
    return true;
  }

  const events = HebrewCalendar.getHolidaysOnDate(new HDate(day), true) ?? [];
  return events.some((event) => (event.getFlags() & flags.CHAG) !== 0);
}

function atTime(day: Date, time: string | undefined, fallbackHour: number): Date {
  const result = new Date(day.getFullYear(), day.getMonth(), day.getDate(), fallbackHour, 0, 0, 0);
  if (time && /^\d{1,2}:\d{2}/.test(time)) {
    const [hours, minutes] = time.split(':').map(Number);
    result.setHours(hours, minutes, 0, 0);
  }
  return result;
}

export function isDuringShabbatOrYomTov(instant: Date): boolean {
  const day = dateOnly(instant);
  const t = instant.getTime();

  if (isShabbatOrYomTovDay(day)) {
    // Continues into the next day (Shabbat + Yom Tov back to back).
    if (isShabbatOrYomTovDay(addDays(day, 1))) {
      return true;
    }
    const { zmanim } = getJewishDay(day);
    const end = atTime(day, zmanim.nightfall ?? zmanim.tzeit ?? zmanim.havdalah, END_OF_DAY_HOUR);
    return t < end.getTime();
  }

  // Eve: the sacred period starts at candle lighting.
  if (isShabbatOrYomTovDay(addDays(day, 1))) {
    const { zmanim } = getJewishDay(day);
    const start = atTime(day, zmanim.candleLighting ?? zmanim.sunset, 16);
    return t > start.getTime() + EDGE_TOLERANCE_MS;
  }

  return false;
}

const ADVANCE_BUFFER_MS = 60 * 60 * 1000;
const MAX_ADVANCE_DAYS = 10;

/**
 * For a notification that would fall inside Shabbat / Yom Tov: the closest earlier moment
 * (same clock time on the previous day(s), capped one hour before candle lighting) that is
 * outside the sacred period. Returns null if that moment is already in the past.
 * Returns the original date untouched when it is not inside Shabbat / Yom Tov.
 */
export function getAdvancedTriggerDate(trigger: Date, now: number = Date.now()): Date | null {
  if (!isDuringShabbatOrYomTov(trigger)) {
    return trigger;
  }

  let candidate = new Date(trigger.getTime());
  // Trigger on the eve itself, after candle lighting: stay on the same day.
  const triggerDay = dateOnly(trigger);
  if (!isShabbatOrYomTovDay(triggerDay)) {
    const { zmanim } = getJewishDay(triggerDay);
    const start = atTime(triggerDay, zmanim.candleLighting ?? zmanim.sunset, 16);
    candidate = new Date(start.getTime() - ADVANCE_BUFFER_MS);
    return candidate.getTime() > now ? candidate : null;
  }
  for (let i = 0; i < MAX_ADVANCE_DAYS && isDuringShabbatOrYomTov(candidate); i += 1) {
    candidate = new Date(
      candidate.getFullYear(),
      candidate.getMonth(),
      candidate.getDate() - 1,
      candidate.getHours(),
      candidate.getMinutes(),
    );
  }

  if (isDuringShabbatOrYomTov(candidate)) {
    return null;
  }

  // If the day after the candidate is sacred, keep a buffer before candle lighting.
  const candidateDay = dateOnly(candidate);
  if (isShabbatOrYomTovDay(addDays(candidateDay, 1))) {
    const { zmanim } = getJewishDay(candidateDay);
    const start = atTime(candidateDay, zmanim.candleLighting ?? zmanim.sunset, 16);
    const latest = start.getTime() - ADVANCE_BUFFER_MS;
    if (candidate.getTime() > latest) {
      candidate = new Date(latest);
    }
  }

  return candidate.getTime() > now ? candidate : null;
}

const WEEKDAYS_HE = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

/** Prefix that keeps an advanced reminder's wording ("מחר", "היום") true. */
export function describeAdvancedReminderDay(date: Date, hebrewDate: string): string {
  return `תזכורת מוקדמת ל${date.getDay() === 6 ? '' : 'יום '}${WEEKDAYS_HE[date.getDay()]} ${hebrewDate}: `;
}
