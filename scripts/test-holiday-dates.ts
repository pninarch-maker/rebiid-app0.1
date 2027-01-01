/**
 * Fast / holiday reminder dates checked against @hebcal/core as an independent oracle.
 * Run: npm run test:holiday-dates
 */
import { HDate, HebrewCalendar, Locale, flags } from '@hebcal/core';

import { getDefaultReminderEngineSettings } from '../src/engine/reminders/defaultSettings';
import { getAppRemindersForDay } from '../src/engine/reminders/ruleEngine';

const settings = {
  ...getDefaultReminderEngineSettings(true),
  disabledBuiltInReminderIds: [] as string[],
  minhag: 'ashkenazi' as const,
};
const FIRST = 5786;
const LAST = 5795;

const key = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const shift = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);

const events = HebrewCalendar.calendar({
  start: new HDate(1, 'Tishrei', FIRST).greg(),
  end: new HDate(29, 'Elul', LAST).greg(),
  il: true,
  omer: true,
  sedrot: false,
});
const datesOf = (pred: (desc: string) => boolean): string[] =>
  events.filter((e) => pred(e.getDesc())).map((e) => key(e.getDate().greg()));

// Engine: date keys on which a rule fires
const fired = new Map<string, string[]>();
for (
  let d = new HDate(1, 'Tishrei', FIRST).greg(), end = new HDate(29, 'Elul', LAST).greg();
  d <= end;
  d = shift(d, 1)
) {
  for (const r of getAppRemindersForDay(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12), settings, [])) {
    if (r.ruleId) {
      const list = fired.get(r.ruleId) ?? [];
      list.push(key(d));
      fired.set(r.ruleId, list);
    }
  }
}

function check(ruleId: string, expected: string[], label = ruleId): void {
  const actual = fired.get(ruleId) ?? [];
  const e = [...expected].sort().join(',');
  const a = [...actual].sort().join(',');
  if (e !== a) {
    throw new Error(`${label}\n  expected ${e}\n  actual   ${a}`);
  }
  console.log(`✓ ${label}: ${expected.length} dates match hebcal`);
}

const obs = (name: string) => datesOf((d) => d === name);
const eve = (dates: string[]) => dates.map((k) => key(shift(new Date(`${k}T12:00:00`), -1)));

for (const [base, label] of [
  ['Tzom Gedaliah', 'tzom_gedalia'],
  ['Asara B\'Tevet', 'asara_betevet'],
  ['Tzom Tammuz', 'seventeenth_tammuz'],
  ["Ta'anit Esther", 'taanit_esther'],
] as const) {
  const days = obs(base);
  check(`${label}_begins`, days);
  check(`${label}_ends`, days);
  check(label, eve(days));
}

const tisha = obs("Tish'a B'Av");
check('tisha_bav_fast_ends', tisha);
check('tisha_bav_fast_begins', eve(tisha));
check('yom_kippur_fast_ends', obs('Yom Kippur'));
check('yom_kippur_fast_begins', eve(obs('Yom Kippur')));
check('aseret_begins', datesOf((d) => d.startsWith('Rosh Hashana ') && !d.includes('II') && !d.includes('LaBehemot')));
check('prepare_sukkah', obs('Sukkot I').map((k) => key(shift(new Date(`${k}T12:00:00`), -7))));
check('sell_chametz', obs('Pesach I').map((k) => key(shift(new Date(`${k}T12:00:00`), -14))));
check('shushan_purim', obs('Shushan Purim'));
check('shavuot_candles', obs('Erev Shavuot'));
check('chanukah_first_night', datesOf((d) => d === 'Chanukah: 1 Candle'));

// Omer: the count is said on the evening before hebcal's omer day; 49 per year
const omerDays = events.filter((e) => e.getDesc().startsWith('Omer ') || e.constructor.name === 'OmerEvent');
const counts = omerDays.map((e) => key(shift(e.getDate().greg(), -1)));
const omerFired = [...(fired.get('omer_first_night') ?? []), ...(fired.get('omer_daily') ?? [])];
// Friday-night counts are suppressed by the Shabbat guard at scheduling time, not by the engine.
if (omerFired.sort().join() !== counts.sort().join()) {
  throw new Error(`omer counts differ: ${omerFired.length} vs ${counts.length}`);
}
console.log(`✓ omer: ${counts.length} counts, each on the evening before the hebcal omer day`);

// Eruv tavshilin: Yom Tov run ending on Friday, fired on the erev
const yomTovDays = new Set(
  events.filter((e) => (e.getFlags() & flags.CHAG) !== 0).map((e) => key(e.getDate().greg())),
);
const eruv: string[] = [];
for (const k of yomTovDays) {
  const d = new Date(`${k}T12:00:00`);
  if (d.getDay() === 5 && !yomTovDays.has(key(shift(d, -1)))) {
    eruv.push(key(shift(d, -1))); // single-day run ending Friday
  } else if (d.getDay() === 5) {
    // find start of the run
    let start = d;
    while (yomTovDays.has(key(shift(start, -1)))) start = shift(start, -1);
    eruv.push(key(shift(start, -1)));
  }
}
check('eruv_tavshilin', [...new Set(eruv)]);

// Rosh Chodesh month names: always the month being announced
const rc = HebrewCalendar.calendar({
  start: new HDate(1, 'Tishrei', FIRST).greg(),
  end: new HDate(29, 'Elul', FIRST).greg(),
  il: true,
  noHolidays: false,
}).filter((e) => e.getDesc().startsWith('Rosh Chodesh '));
let rcChecked = 0;
for (const e of rc) {
  const month = e.getDesc().replace('Rosh Chodesh ', '');
  const heb = Locale.gettext(month, 'he-x-NoNikud');
  const day = e.getDate().greg();
  const before = shift(day, -1);
  const msg = getAppRemindersForDay(new Date(before.getFullYear(), before.getMonth(), before.getDate(), 12), settings, [])
    .find((r) => r.ruleId === 'rosh_chodesh_tomorrow')?.message;
  if (msg && !msg.includes(heb)) {
    throw new Error(`Rosh Chodesh ${month} on ${key(day)}: message "${msg}" lacks ${heb}`);
  }
  rcChecked += msg ? 1 : 0;
}
console.log(`✓ rosh chodesh month names checked on ${rcChecked} announcements`);
console.log('All holiday date checks passed.');
