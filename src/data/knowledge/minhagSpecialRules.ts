/**
 * Hand-written display rules for minhag records whose schedule cannot be derived from the
 * generic "exact date" columns (relative dates, Shabbatot, Chanukah, fasts deferred from
 * Shabbat, multi-week periods ...). Records are matched by name + month + rule so that
 * re-importing the workbook keeps working as long as those three cells stay the same.
 *
 * Display convention (same as the generic matcher): a record is shown on the Hebrew date
 * where the user should see it; "night before" items (ליל ...) are shown on the preceding day.
 */
import { HDate } from '@hebcal/core';

import {
  getChanukahCandleNight,
  getChanukahDay,
  getObservedFastDate,
  getShabbatParasha,
  getWeekShabbat,
  hdateAddDays,
  isRoshChodeshDay,
} from './hebcalDay';
import type { KnowledgeRecord } from './matchRecords';
import { getShabbatPredicate, matchesShabbatRecordOnDate } from './shabbatMatch';

export type MinhagDayMatcher = (hdate: HDate) => boolean;

const SHOVAVIM_WEEK_PARASHOT = new Set(['Vaera', 'Bo', 'Beshalach', 'Yitro', 'Mishpatim']);

function recordKey(record: KnowledgeRecord): string {
  return [record['שם קצר'], record['חודש'], record['תאריך / כלל']].map((cell) => cell?.trim() ?? '').join('|');
}

function isOnDay(hdate: HDate, target: HDate): boolean {
  return hdate.abs() === target.abs();
}

function isObservedFast(
  fast: Parameters<typeof getObservedFastDate>[0],
  offset = 0,
): MinhagDayMatcher {
  return (hdate) => isOnDay(hdate, hdateAddDays(getObservedFastDate(fast, hdate.getFullYear()), offset));
}

function isSpecificDay(month: string, day: number): MinhagDayMatcher {
  return (hdate) => hdate.getMonthName() === month && hdate.getDate() === day;
}

/** Selichot (Ashkenaz): Motzei Shabbat, at least four days before Rosh Hashana. Shown on that Saturday. */
function isLeilSelichot(hdate: HDate): boolean {
  if (hdate.getMonthName() !== 'Elul' || hdate.getDay() !== 6) {
    return false;
  }
  const roshHashana = new HDate(1, 'Tishrei', hdate.getFullYear() + 1);
  let selichot = roshHashana.abs() - (roshHashana.getDay() === 6 ? 7 : roshHashana.getDay() + 1);
  if (roshHashana.abs() - selichot < 4) {
    selichot -= 7;
  }
  return hdate.abs() === selichot;
}

/** Shovavim: Shabbat Shemot (plus the Friday before) through Shabbat Mishpatim, every day. */
function isShovavimDay(hdate: HDate): boolean {
  const shabbat = getWeekShabbat(hdate);
  const parasha = getShabbatParasha(shabbat);
  if (!parasha) {
    return false;
  }
  if (SHOVAVIM_WEEK_PARASHOT.has(parasha)) {
    return true;
  }
  return parasha === 'Shemot' && hdate.getDay() >= 5;
}

/** The Tuesday of the week of Parashat Beshalach. */
function isParashatHaManDay(hdate: HDate): boolean {
  return hdate.getDay() === 2 && getShabbatParasha(getWeekShabbat(hdate)) === 'Beshalach';
}

/** Mon-Thu-Mon fast days after Rosh Chodesh Cheshvan (1 Cheshvan is its last Rosh Chodesh day). */
function isBehabDay(hdate: HDate): boolean {
  if (hdate.getMonthName() !== 'Cheshvan' || hdate.getDate() > 20) {
    return false;
  }

  const firstWeekdayAfter = (from: HDate, weekday: number): HDate => {
    let candidate = hdateAddDays(from, 1);
    while (candidate.getDay() !== weekday) {
      candidate = hdateAddDays(candidate, 1);
    }
    return candidate;
  };

  const firstMonday = firstWeekdayAfter(new HDate(1, 'Cheshvan', hdate.getFullYear()), 1);
  const thursday = firstWeekdayAfter(firstMonday, 4);
  const secondMonday = firstWeekdayAfter(thursday, 1);
  return [firstMonday, thursday, secondMonday].some((target) => isOnDay(hdate, target));
}

/**
 * Yom Kippur Katan: erev Rosh Chodesh (the day before its first day), moved to Thursday when
 * that day is Friday or Shabbat. Not observed before Rosh Hashana or before Nisan.
 */
function isYomKippurKatanDay(hdate: HDate): boolean {
  for (const offset of [1, 2, 3]) {
    const firstRoshChodeshDay = hdateAddDays(hdate, offset);
    if (!isRoshChodeshDay(firstRoshChodeshDay) || isRoshChodeshDay(hdateAddDays(firstRoshChodeshDay, -1))) {
      continue;
    }

    const erev = hdateAddDays(firstRoshChodeshDay, -1);
    const month = hdateAddDays(firstRoshChodeshDay, firstRoshChodeshDay.getDate() === 30 ? 1 : 0).getMonthName();
    if (month === 'Nisan') {
      return false;
    }

    // Erev Friday/Shabbat is moved back to the preceding Thursday.
    const observed = erev.getDay() === 5 ? -1 : erev.getDay() === 6 ? -2 : 0;
    return hdate.abs() === erev.abs() + observed;
  }
  return false;
}

/** Purim Meshulash (Jerusalem): 15 Adar falls on Shabbat -> Friday, Shabbat and Sunday. */
function isPurimMeshulash(hdate: HDate): boolean {
  const year = hdate.getFullYear();
  const shushanPurim = new HDate(15, HDate.isLeapYear(year) ? 'Adar II' : 'Adar', year);
  if (shushanPurim.getDay() !== 6) {
    return false;
  }
  const distance = hdate.abs() - shushanPurim.abs();
  return distance >= -1 && distance <= 1;
}

const RULES: Record<string, MinhagDayMatcher> = {
  // Prayer changes that happen once, not for the whole season: Mashiv HaRuach starts at Mussaf of 22 Tishrei.
  'משיב הרוח ומוריד הגשם|תשרי|כ״ב תשרי': isSpecificDay('Tishrei', 22),
  // Yizkor on Yom Kippur and on Shmini Atzeret only (not the days in between).
  'יזכור|תשרי|י׳ תשרי': (hdate) =>
    hdate.getMonthName() === 'Tishrei' && (hdate.getDate() === 10 || hdate.getDate() === 22),

  'יום כיפור קטן|כל השנה|ערב ראש חודש': isYomKippurKatanDay,

  // Rosh Chodesh (hebcal knows the 30th/1st split and never marks Rosh Hashana).
  'יעלה ויבוא|כל השנה|ראש חודש': isRoshChodeshDay,
  'סעודת ראש חודש|כל השנה|ראש חודש': isRoshChodeshDay,
  'מיעוט מלאכה|כל השנה|ראש חודש': isRoshChodeshDay,
  'לישועתך קיוויתי|כל השנה|ליל ראש חודש': (hdate) => isRoshChodeshDay(hdateAddDays(hdate, 1)),
  // Kiddush Levana window (3rd-15th): shown when the window opens and on its last day.
  'קידוש לבנה|כל השנה|מוצאי ראש חודש / תחילת החודש': (hdate) =>
    hdate.getDate() === 3 || hdate.getDate() === 15,

  // Chanukah follows the real length of Kislev (7 or 8 full days after the first).
  'הדלקת נרות חנוכה|כסלו|כ״ה כסלו–ב׳/ג׳ טבת': (hdate) => getChanukahCandleNight(hdate) !== null,
  'הנרות הללו ומעוז צור|כסלו|לאחר הדלקת הנרות': (hdate) => getChanukahCandleNight(hdate) !== null,
  'על הניסים|כסלו|ימי חנוכה': (hdate) => getChanukahDay(hdate) !== null,
  'הלל שלם|כסלו|ימי חנוכה': (hdate) => getChanukahDay(hdate) !== null,
  'מאכלי שמן|כסלו|ימי חנוכה': (hdate) => getChanukahDay(hdate) !== null,
  'מאכלי חלב|כסלו|ימי חנוכה': (hdate) => getChanukahDay(hdate) !== null,
  'דמי חנוכה וצדקה|כסלו|ימי חנוכה': (hdate) => getChanukahDay(hdate) !== null,
  'זאת חנוכה|טבת|היום השמיני של חנוכה': (hdate) => getChanukahDay(hdate) === 8,
  'שריפת פתילות|טבת|לאחר חנוכה': (hdate) => getChanukahDay(hdateAddDays(hdate, -1)) === 8,

  // Weekday customs tied to a parasha / to Rosh Chodesh Cheshvan.
  'שובבי״ם|טבת|משבת פרשת שמות': isShovavimDay,
  'פרשת המן|שבט|יום שלישי של פרשת בשלח': isParashatHaManDay,
  'תעניות בה״ב|חשוון|בה״ב לאחר ראש חודש': isBehabDay,

  // Purim Meshulash only exists in years where 15 Adar is Shabbat.
  'פורים משולש|אדר|פורים החל סמוך לשבת בירושלים': isPurimMeshulash,

  // Fasts (and customs attached to them) follow the observed day when Shabbat interferes.
  'צום גדליה|תשרי|ג׳ תשרי או נדחה': isObservedFast('gedaliah'),
  'תענית אסתר|אדר|י״ג אדר או מוקדם': isObservedFast('esther'),
  'צום י״ז בתמוז|תמוז|י״ז תמוז או נדחה': isObservedFast('tammuz17'),
  'תענית בכורות|ניסן|י״ד ניסן': isObservedFast('bechorot'),
  'בדיקת חמץ|ניסן|ליל י״ד ניסן': (hdate) => isBedikatChametzDay(hdate),
  'ביעור חמץ|ניסן|בוקר י״ד ניסן': (hdate) => isBiurChametzDay(hdate),
  // Erev / night of Tish'a B'Av are shown on the day before the (observed) fast day.
  'סעודה מפסקת|אב|ערב ט׳ באב': isObservedFast('av9', -1),
  'איכה וקינות|אב|ליל ט׳ באב': isObservedFast('av9', -1),
  'מנהגי אבלות|אב|ט׳ באב': isObservedFast('av9'),
  'קידוש לבנה|אב|מוצאי ט׳ באב': isObservedFast('av9'),
  'המשך מנהגי האבלות|אב|י׳ אב עד חצות': isObservedFast('av9', 1),

  'סליחות אשכנז|אלול|מוצאי שבת שלפני ראש השנה': isLeilSelichot,
};

/** Bedikat chametz is on the night of 14 Nisan (shown on 13 Nisan); Thursday night when 14 Nisan is Shabbat. */
function isBedikatChametzDay(hdate: HDate): boolean {
  const erevPesach = new HDate(14, 'Nisan', hdate.getFullYear());
  const target = erevPesach.getDay() === 6 ? hdateAddDays(erevPesach, -2) : hdateAddDays(erevPesach, -1);
  return isOnDay(hdate, target);
}

/** Bi'ur chametz on the morning of 14 Nisan; Friday when 14 Nisan is Shabbat. */
function isBiurChametzDay(hdate: HDate): boolean {
  const erevPesach = new HDate(14, 'Nisan', hdate.getFullYear());
  return isOnDay(hdate, erevPesach.getDay() === 6 ? hdateAddDays(erevPesach, -1) : erevPesach);
}

export function getSpecialMinhagMatcher(record: KnowledgeRecord): MinhagDayMatcher | null {
  const shabbatPredicate = getShabbatPredicate(record);
  if (shabbatPredicate) {
    return (hdate) => matchesShabbatRecordOnDate(shabbatPredicate, hdate);
  }

  return RULES[recordKey(record)] ?? null;
}
