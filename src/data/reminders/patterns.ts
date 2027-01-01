import { HDate } from '@hebcal/core';

import { isBirkatHaChamaEve, isBirkatHaChamaGregorianDate } from './birkatHaChamaDates';
import { isErevRoshChodeshSivan, isYomKippurKatanDay } from './yomKippurKatan';
import { isShabbatMevarchim } from '@/src/data/knowledge/hebrewDate';
import { isTaanitBechorotDay, isTaanitBechorotEve } from './taanitBechorot';

import { daysUntilHebrewDate, hasHolidayKeyword, isOmerDay, isRoshChodeshDay, isYomTovHDate, type DayCalendarContext } from '@/src/engine/reminders/dayContext';
import type { BuiltInReminderRule, ReminderEngineSettings } from '@/src/engine/reminders/types';

export const REMINDER_PATTERNS = {
  roshChodeshToday: 'rosh_chodesh_today',
  roshChodeshTomorrow: 'rosh_chodesh_tomorrow',
  omerDaily: 'omer_daily',
  omerFirstNight: 'omer_first_night',
  chanukahFirstNight: 'chanukah_first_night',
  chanukahFriday: 'chanukah_friday',
  chanukahMotzeiShabbat: 'chanukah_motzei_shabbat',
  eruvTavshilin: 'eruv_tavshilin',
  prepareExistingFlame: 'prepare_existing_flame',
  roshChodeshIyarFriday: 'rosh_chodesh_iyar_friday',
  ashkenaziSelichot: 'ashkenazi_selichot',
  tishaBavPostponed: 'tisha_bav_postponed',
  yomTovShabbatFollows: 'yom_tov_shabbat_follows',
  birkatHaChamaEve: 'birkat_hachama_eve',
  birkatHaChamaDay: 'birkat_hachama_day',
  taanitBechorotDay: 'taanit_bechorot_day',
  taanitBechorotEve: 'taanit_bechorot_eve',
  erevRoshChodeshSivan: 'erev_rosh_chodesh_sivan',
  yomKippurKatan: 'yom_kippur_katan',
  bedikatChametz: 'bedikat_chametz',
  chametzEatingEnd: 'chametz_eating_end',
  chametzBurnDay: 'chametz_burn_day',
  chametzShabbatEve: 'chametz_shabbat_eve',
  shabbatMevarchim: 'shabbat_mevarchim',
} as const;

export type ReminderPatternId = (typeof REMINDER_PATTERNS)[keyof typeof REMINDER_PATTERNS];

/**
 * Erev Yom Tov whose Yom Tov (run) ends on Friday, i.e. Shabbat follows immediately:
 * tomorrow is Yom Tov, today is not, and the last consecutive Yom Tov day is Friday.
 * (Yom Tov on Thursday only, or Chol HaMoed, needs no eruv tavshilin.)
 */
function isYomTovShabbatSequence(ctx: DayCalendarContext): boolean {
  if (isYomTovHDate(ctx.hdate, ctx.israel)) {
    return false;
  }
  let day = new HDate(ctx.tomorrow);
  if (!isYomTovHDate(day, ctx.israel)) {
    return false;
  }
  while (isYomTovHDate(new HDate(day.abs() + 1), ctx.israel)) {
    day = new HDate(day.abs() + 1);
  }
  return day.getDay() === 5;
}

/** 14 Nisan of the Hebrew year of `hdate` (Nisan is in the same Hebrew year as the preceding Tishrei). */
function erevPesach(hdate: HDate): HDate {
  return new HDate(14, 'Nisan', hdate.getFullYear());
}

function isErevPesachShabbat(hdate: HDate): boolean {
  return erevPesach(hdate).getDay() === 6;
}

export function matchesReminderPattern(
  rule: BuiltInReminderRule,
  ctx: DayCalendarContext,
  settings: ReminderEngineSettings,
): boolean {
  void settings;

  switch (rule.patternId) {
    case REMINDER_PATTERNS.roshChodeshToday:
      return isRoshChodeshDay(ctx.events);
    case REMINDER_PATTERNS.roshChodeshTomorrow:
      return isRoshChodeshDay(ctx.tomorrowEvents);
    // The count is said on the evening BEFORE the calendar day of the omer number:
    // tonight's count is tomorrow's hebcal omer day.
    case REMINDER_PATTERNS.omerDaily:
      return ctx.tomorrowEvents.some((event) => event.isOmer && (event.omerDay ?? 0) >= 2);
    case REMINDER_PATTERNS.omerFirstNight:
      return ctx.tomorrowEvents.some((event) => event.isOmer && event.omerDay === 1);
    // hebcal dates "Chanukah: N Candle(s)" on the evening the candles are lit.
    case REMINDER_PATTERNS.chanukahFirstNight:
      return hasHolidayKeyword(ctx.events, ['Chanukah: 1 Candle']);
    case REMINDER_PATTERNS.chanukahFriday:
      return ctx.isFriday && hasHolidayKeyword(ctx.events, ['Candle']);
    case REMINDER_PATTERNS.chanukahMotzeiShabbat:
      return ctx.isSaturday && hasHolidayKeyword(ctx.events, ['Candle']);
    case REMINDER_PATTERNS.shabbatMevarchim:
      return ctx.isFriday && isShabbatMevarchim(ctx.tomorrow);
    case REMINDER_PATTERNS.eruvTavshilin:
      return isYomTovShabbatSequence(ctx);
    case REMINDER_PATTERNS.prepareExistingFlame:
      return isYomTovShabbatSequence(ctx);
    case REMINDER_PATTERNS.yomTovShabbatFollows:
      return isYomTovShabbatSequence(ctx);
    case REMINDER_PATTERNS.roshChodeshIyarFriday:
      return (
        ctx.isFriday &&
        isRoshChodeshDay(ctx.tomorrowEvents) &&
        ctx.tomorrow.getMonthName() === 'Iyyar' &&
        ctx.tomorrow.getDate() === 1
      );
    case REMINDER_PATTERNS.ashkenaziSelichot: {
      if (!ctx.isSaturday) {
        return false;
      }
      const days = daysUntilHebrewDate(ctx.hdate, 'Tishrei', 1);
      return [4, 5, 6, 7, 11, 12, 13].includes(days);
    }
    case REMINDER_PATTERNS.tishaBavPostponed: {
      const ninthAv = new HDate(9, 'Av', ctx.hdate.getFullYear());
      if (ninthAv.getDay() !== 6) {
        return false;
      }
      const observedFast = new HDate(10, 'Av', ctx.hdate.getFullYear());
      return ctx.hdate.abs() === observedFast.abs();
    }
    case REMINDER_PATTERNS.birkatHaChamaEve:
      return isBirkatHaChamaEve(ctx.date);
    case REMINDER_PATTERNS.birkatHaChamaDay:
      return isBirkatHaChamaGregorianDate(ctx.date);
    case REMINDER_PATTERNS.taanitBechorotDay:
      return isTaanitBechorotDay(ctx.hdate);
    case REMINDER_PATTERNS.taanitBechorotEve:
      return isTaanitBechorotEve(ctx.hdate);
    case REMINDER_PATTERNS.erevRoshChodeshSivan:
      return isErevRoshChodeshSivan(ctx.tomorrow);
    case REMINDER_PATTERNS.yomKippurKatan:
      return isYomKippurKatanDay(ctx.hdate);
    case REMINDER_PATTERNS.bedikatChametz: {
      // Search for chametz on the night of 14 Nisan (evening of 13 Nisan); Erev Pesach on
      // Shabbat -> Thursday night, i.e. the evening of Thursday 12 Nisan.
      const day = ctx.hdate.getDate();
      if (ctx.hdate.getMonthName() !== 'Nisan') return false;
      return isErevPesachShabbat(ctx.hdate) ? day === 12 : day === 13;
    }
    case REMINDER_PATTERNS.chametzEatingEnd:
      // Erev Pesach on Shabbat: handled by chametzShabbatEve (Friday) instead.
      return (
        ctx.hdate.getMonthName() === 'Nisan' &&
        ctx.hdate.getDate() === 14 &&
        !isErevPesachShabbat(ctx.hdate)
      );
    case REMINDER_PATTERNS.chametzBurnDay:
      // Erev Pesach on Shabbat: chametz is burned on Friday morning.
      if (ctx.hdate.getMonthName() !== 'Nisan') return false;
      return isErevPesachShabbat(ctx.hdate)
        ? ctx.hdate.getDate() === 13
        : ctx.hdate.getDate() === 14;
    case REMINDER_PATTERNS.chametzShabbatEve:
      return (
        ctx.hdate.getMonthName() === 'Nisan' &&
        ctx.hdate.getDate() === 13 &&
        isErevPesachShabbat(ctx.hdate)
      );
    default:
      return false;
  }
}

export function matchesZmanReminderRule(
  rule: BuiltInReminderRule,
  ctx: DayCalendarContext,
  settings: ReminderEngineSettings,
): boolean {
  if (rule.requiresHavdalahMethod && rule.requiresHavdalahMethod !== settings.havdalahMethod) {
    return false;
  }

  switch (rule.zmanAnchor) {
    case 'candleLighting':
      return ctx.isFriday && Boolean(ctx.zmanim.candleLighting);
    case 'sunset':
      if (rule.id === 'pesach_chametz_midday') {
        return ctx.hdate.getMonthName() === 'Nisan' && ctx.hdate.getDate() === 14;
      }
      return ctx.isFriday && Boolean(ctx.zmanim.sunset);
    case 'nightfall':
      if (!ctx.isSaturday || !ctx.zmanim.nightfall) {
        return false;
      }
      if (rule.requiresHavdalahMethod) {
        return settings.havdalahMethod === rule.requiresHavdalahMethod;
      }
      return true;
    default:
      return false;
  }
}
