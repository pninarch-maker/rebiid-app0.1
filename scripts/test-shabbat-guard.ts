/**
 * No notifications during Shabbat or Yom Tov. Run: npm run test:shabbat-guard
 * Uses the default city (Jerusalem): Dec 2026 candle lighting ~15:58, sunset ~16:37, havdalah ~17:18.
 */
import { currentAppSettings } from '../lib/appState';
import { getNotificationTriggerDate } from '../lib/reminderTiming';
import { describeAdvancedReminderDay, getAdvancedTriggerDate, isDuringShabbatOrYomTov } from '../lib/shabbatYomTovGuard';
import { getUpcomingRemindersSync } from '../src/engine/reminders/getUpcomingReminders';

function check(label: string, iso: string, expected: boolean): void {
  const actual = isDuringShabbatOrYomTov(new Date(iso));
  if (actual !== expected) {
    throw new Error(`${label}: expected ${expected} for ${iso}, got ${actual}`);
  }
  console.log(`✓ ${label}`);
}

check('Thursday noon allowed', '2026-12-17T12:00:00', false);
check('Friday morning allowed', '2026-12-18T09:00:00', false);
check('Friday before candle lighting allowed', '2026-12-18T15:30:00', false);
check('Friday night blocked', '2026-12-18T20:00:00', true);
check('Shabbat morning blocked', '2026-12-19T09:00:00', true);
check('Shabbat afternoon blocked', '2026-12-19T16:30:00', true);
check('Motzei Shabbat evening allowed', '2026-12-19T18:30:00', false);
check('Sunday allowed', '2026-12-20T09:00:00', false);
check('Rosh Hashana day 1 (Shabbat) blocked', '2026-09-12T10:00:00', true);
check('Rosh Hashana day 2 (Sunday) blocked', '2026-09-13T10:00:00', true);
check('Rosh Hashana day 2 night after havdalah allowed', '2026-09-13T22:00:00', false);
check('Tzom Gedaliah Monday allowed', '2026-09-14T09:00:00', false);
check('Pesach first day blocked', '2027-04-22T10:00:00', true);
check('Chol HaMoed Pesach (Friday morning) allowed', '2027-04-23T10:00:00', false);
check('Erev Pesach noon allowed', '2027-04-21T12:00:00', false);

// Real reminders: the havdalah / candle-lighting notifications must still be delivered,
// while "Shabbat begins" at sunset (after Shabbat has started) is suppressed.
const upcoming = getUpcomingRemindersSync(3, new Date(2026, 11, 18)) as any[];
function triggerBlocked(ruleId: string): boolean {
  const reminder = upcoming.find((item) => item.ruleId === ruleId);
  if (!reminder) {
    throw new Error(`${ruleId}: not found in upcoming reminders`);
  }
  const trigger = getNotificationTriggerDate(reminder, currentAppSettings as any);
  if (!trigger) {
    throw new Error(`${ruleId}: no trigger date`);
  }
  return isDuringShabbatOrYomTov(trigger);
}
if (triggerBlocked('candle_lighting')) throw new Error('candle_lighting must be delivered');
if (triggerBlocked('havdalah_regular')) throw new Error('havdalah_regular must be delivered after nightfall');
if (!triggerBlocked('shabbat_begins')) throw new Error('shabbat_begins (at sunset) must be suppressed');
console.log('✓ Candle lighting and havdalah delivered; sunset notification suppressed');

// Advancing blocked reminders to before Shabbat / Yom Tov.
const early = new Date(2026, 8, 1).getTime();
function adv(iso: string): Date | null {
  return getAdvancedTriggerDate(new Date(iso), early);
}
function same(label: string, actual: Date | null, expectedIso: string): void {
  if (!actual || actual.getTime() !== new Date(expectedIso).getTime()) {
    throw new Error(`${label}: expected ${expectedIso}, got ${actual?.toString()}`);
  }
  console.log(`✓ ${label}`);
}
same('Shabbat 09:00 reminder moves to Friday 09:00', adv('2026-12-19T09:00:00'), '2026-12-18T09:00:00');
same('Friday-night 20:00 reminder moves to 1h before candle lighting', adv('2026-12-18T20:00:00'), '2026-12-18T14:58:00');
same('Reminder on Sunday Rosh Hashana day 2 moves to Friday before', adv('2026-09-13T09:00:00'), '2026-09-11T09:00:00');
same('Allowed time is unchanged', adv('2026-12-17T10:00:00'), '2026-12-17T10:00:00');
if (getAdvancedTriggerDate(new Date('2026-12-19T09:00:00'), new Date('2026-12-18T12:00:00').getTime()) !== null) {
  throw new Error('advanced time already in the past must be dropped');
}
console.log('✓ Advanced time in the past is dropped');
if (describeAdvancedReminderDay(new Date(2026, 11, 19), 'ט׳ בטבת תשפ״ז') !== 'תזכורת מוקדמת לשבת ט׳ בטבת תשפ״ז: ') {
  throw new Error('prefix wording');
}
console.log('All Shabbat/Yom Tov notification guard checks passed.');
