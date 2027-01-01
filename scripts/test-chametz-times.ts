/**
 * Erev Pesach chametz reminders: dates and exact zmanim.
 * Run: npm run test:chametz
 */
import { HDate, Zmanim } from '@hebcal/core';

import { getDefaultReminderEngineSettings } from '../src/engine/reminders/defaultSettings';
import { getAppRemindersForDay } from '../src/engine/reminders/ruleEngine';
import { calculateHalachicZmanim } from '../src/engine/zmanim/calculate';
import { createZmanimLocation } from '../src/engine/zmanim/location';
import { getZmanim } from '../src/engine/zmanim';

const settings = { ...getDefaultReminderEngineSettings(true), disabledBuiltInReminderIds: [] as string[] };
const location = createZmanimLocation();
const CHAMETZ = [
  'bedikat_chametz',
  'biur_chametz',
  'pesach_stop_eating_chametz',
  'pesach_burn_chametz',
  'pesach_stop_eating_chametz_shabbat',
];

function ids(d: Date): string[] {
  return getAppRemindersForDay(d, { ...settings, minhag: 'ashkenazi' }, [])
    .map((r) => r.ruleId ?? '')
    .filter((id) => CHAMETZ.includes(id));
}
function fmt(t: Date): string {
  return t.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: location.getTzid() });
}
function assert(cond: boolean, msg: string): void {
  if (!cond) throw new Error(msg);
  console.log(`✓ ${msg}`);
}

let shabbatYears = 0;
for (let y = 5785; y <= 5800; y++) {
  const erev = new HDate(14, 'Nisan', y);
  const greg = erev.greg();
  const shabbat = erev.getDay() === 6;
  if (shabbat) shabbatYears++;
  const at = (offset: number) => new Date(greg.getFullYear(), greg.getMonth(), greg.getDate() + offset, 12);
  const label = `${greg.toISOString().slice(0, 10)} (14 Nisan ${y}, weekday ${erev.getDay()})`;

  // Dates
  if (shabbat) {
    assert(ids(at(-2)).join() === 'bedikat_chametz', `${label}: Thursday = bedikah only`);
    assert(
      ids(at(-1)).sort().join() === ['biur_chametz', 'pesach_burn_chametz', 'pesach_stop_eating_chametz_shabbat'].sort().join(),
      `${label}: Friday = burn + Shabbat-eve eating notice`,
    );
    assert(ids(at(0)).length === 0, `${label}: nothing on Shabbat itself`);
  } else {
    assert(ids(at(-1)).join() === 'bedikat_chametz', `${label}: evening of 13 Nisan = bedikah only`);
    assert(
      ids(at(0)).sort().join() === ['biur_chametz', 'pesach_burn_chametz', 'pesach_stop_eating_chametz'].sort().join(),
      `${label}: 14 Nisan = eating end + burn`,
    );
  }

  // Exact times (GRA default): eating = sofZmanTfilla GRA, burning = hebcal sofZmanBiurChametzGRA
  const day = shabbat ? at(0) : at(0);
  const z = new Zmanim(location, day, false);
  const ours = getZmanim(day);
  assert(ours.sofZmanAchilatChametz === fmt(z.sofZmanTfilla()), `${label}: eating end ${ours.sofZmanAchilatChametz} == hebcal ${fmt(z.sofZmanTfilla())}`);
  assert(ours.sofZmanBiurChametz === fmt(z.sofZmanBiurChametzGRA()), `${label}: burn end ${ours.sofZmanBiurChametz} == hebcal ${fmt(z.sofZmanBiurChametzGRA())}`);

  // Magen Avraham: eating == hebcal sofZmanTfillaMGA (72 min), burn later than eating, earlier than GRA burn
  const mga = calculateHalachicZmanim(z, location, 'magen_avraham', {}, 'regular' as never, erev.getDay());
  assert(mga.sofZmanAchilatChametz === fmt(z.sofZmanTfillaMGA()), `${label}: MGA eating end ${mga.sofZmanAchilatChametz} == hebcal ${fmt(z.sofZmanTfillaMGA())}`);
  assert((mga.sofZmanBiurChametz ?? '') < (ours.sofZmanBiurChametz ?? ''), `${label}: MGA burn end earlier than GRA`);
}
console.log('Chametz time checks passed.');
