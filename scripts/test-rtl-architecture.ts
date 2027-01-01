/**
 * RTL architecture regression checks (source + calendar mapping; no RN runtime).
 * Run: npm run test:rtl
 */
import fs from 'node:fs';
import path from 'node:path';

import {
  CALENDAR_ENGINE_WEEKDAY_HEADERS,
  getVisualWeekdayHeadersLeftToRight,
  mapEngineWeekToVisualOrder,
} from '../lib/calendarWeekLayout';
import { formatAppearanceSentence, getTimeOfDayGreeting } from '../lib/rebiidCopy';
import { normalizeTimeInput } from '../lib/timeInput';

function assert(label: string, condition: boolean): void {
  if (!condition) {
    throw new Error(`Assertion failed: ${label}`);
  }
  console.log(`✓ ${label}`);
}

function read(rel: string): string {
  return fs.readFileSync(path.resolve(rel), 'utf8');
}

const rtlArch = read('lib/rtlArchitecture.ts');
const layout = read('constants/layout.ts');
const rootLayout = read('app/_layout.tsx');
const bottomNav = read('src/components/navigation/BottomNavigation.tsx');
const zmanimList = read('src/components/ZmanimRowList.tsx');
const hero = read('src/components/home/HebrewDateHero.tsx');
const physicalRow = read('src/components/rtl/PhysicalRow.tsx');
const rtlText = read('src/components/rtl/RtlText.tsx');

assert(
  'RTL_HEADING_TEXT uses textAlign right + writingDirection rtl + width 100%',
  /export const RTL_HEADING_TEXT[\s\S]*?textAlign:\s*'right'/.test(rtlArch) &&
    /export const RTL_BLOCK_TEXT[\s\S]*?writingDirection:\s*'rtl'/.test(rtlArch) &&
    /export const RTL_BLOCK_TEXT[\s\S]*?width:\s*'100%'/.test(rtlArch),
);

assert(
  'RTL_BLOCK_CONTAINER includes physicalStyleDirection (direction ltr on native)',
  rtlArch.includes('...physicalStyleDirection') &&
    rtlArch.includes("default: { direction: 'ltr' }"),
);

assert(
  'LTR_VALUE_TEXT is physical-left LTR',
  /export const LTR_VALUE_TEXT[\s\S]*?textAlign:\s*'left'/.test(rtlArch) &&
    /export const LTR_VALUE_TEXT[\s\S]*?writingDirection:\s*'ltr'/.test(rtlArch),
);

assert(
  'LTR_VALUE_TEXT_END is physical-right LTR',
  /export const LTR_VALUE_TEXT_END[\s\S]*?textAlign:\s*'right'/.test(rtlArch) &&
    /export const LTR_VALUE_TEXT_END[\s\S]*?writingDirection:\s*'ltr'/.test(rtlArch),
);

assert(
  'mergeRtlHeadingTextStyle applies RTL_HEADING_TEXT last',
  rtlArch.includes('...RTL_HEADING_TEXT'),
);

assert(
  'TAB_ROUTE_PHYSICAL_LTR_ORDER is settings|reminders|calendar|index',
  /TAB_ROUTE_PHYSICAL_LTR_ORDER\s*=\s*\[[\s\S]*?'settings'[\s\S]*?'reminders'[\s\S]*?'calendar'[\s\S]*?'index'/.test(
    rtlArch,
  ),
);

assert(
  'BottomNavigation uses TAB_ROUTE_PHYSICAL_LTR_ORDER',
  bottomNav.includes('TAB_ROUTE_PHYSICAL_LTR_ORDER'),
);

assert(
  'Calendar visual headers: ש … א left-to-right',
  getVisualWeekdayHeadersLeftToRight().join('|') === 'ש|ו|ה|ד|ג|ב|א',
);

assert(
  'Calendar mapEngineWeekToVisualOrder matches headers',
  mapEngineWeekToVisualOrder([...CALENDAR_ENGINE_WEEKDAY_HEADERS]).join('|') === 'ש|ו|ה|ד|ג|ב|א',
);

assert(
  'No runtime I18nManager.forceRTL() in app/_layout.tsx',
  !rootLayout.includes('forceRTL') && !rootLayout.includes('I18nManager'),
);

assert(
  'physicalHebrewRow no longer uses row-reverse',
  !layout.includes("flexDirection: 'row-reverse'"),
);

assert(
  'physicalLtrRow documents first-child = physical left',
  layout.includes("first child = physical left") ||
    physicalRow.includes('first child = physical left'),
);

assert(
  'ZmanimRowList renders time before label (physical left → right)',
  zmanimList.indexOf('<LtrValueText') < zmanimList.indexOf('<RtlText inRow'),
);

assert(
  'HebrewDateHero renders the Hebrew Gregorian phrase with RtlText (not LtrValueText)',
  hero.includes('RtlText variant="heading"') &&
    !hero.includes('LtrValueText') &&
    /<RtlText style=\{\[styles\.gregorianDate[\s\S]*?\{gregorianDate\}/.test(hero),
);

// Bidi regression: "1 בינואר 2027" is a Hebrew phrase. Rendered with an LTR base direction the
// algorithm scrambles it to "בינואר 2027 1". Only pure times/emails/URLs/versions may be LTR.
const detailsModal = read('src/components/ReminderDetailsModal.tsx');
assert(
  'Gregorian date rows never use valueDirection="ltr"',
  !/label=\{ModalCopy\.gregorianDate\}[\s\S]{0,120}valueDirection="ltr"/.test(detailsModal),
);
for (const sample of ['1 בינואר 2027', '9 בפברואר 2027', '28 במרץ 2027', '31 בדצמבר 2027']) {
  assert(
    `Gregorian sample "${sample}" is Hebrew text starting with a digit (needs RTL base)`,
    /^\d{1,2} ב[\u0590-\u05FF]+ \d{4}$/.test(sample),
  );
}

assert(
  'BottomNavigation is a tablist with minHeight (no fixed height) and font scaling cap',
  bottomNav.includes('accessibilityRole="tablist"') &&
    bottomNav.includes('minHeight') &&
    bottomNav.includes('maxFontSizeMultiplier={1.3}'),
);

// Greeting: 'unspecified' has no title; male/female keep theirs; no emoji in the plain text.
const morning = new Date(2027, 0, 1, 9, 0);
const night = new Date(2027, 0, 1, 23, 0);
assert('unspecified greeting has no title', getTimeOfDayGreeting(morning, 'unspecified') === 'בוקר טוב');
assert('male greeting keeps רבי', getTimeOfDayGreeting(morning, 'male') === 'בוקר טוב רבי');
assert('female greeting keeps רבנית', getTimeOfDayGreeting(night, 'female') === 'לילה טוב רבנית');
assert(
  'greeting text contains no emoji',
  !/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(getTimeOfDayGreeting(night, 'male')),
);
assert(
  'appearance sentence reads "תופיע ביום חמישי"',
  formatAppearanceSentence('יום חמישי') === 'תופיע ביום חמישי',
);

assert('time input accepts 09:30', normalizeTimeInput('09:30') === '09:30');
assert('time input pads 9:05', normalizeTimeInput('9:05') === '09:05');
assert('time input rejects 24:00', normalizeTimeInput('24:00') === null);
assert('time input rejects 12:60', normalizeTimeInput('12:60') === null);
assert('time input rejects text', normalizeTimeInput('בוקר') === null);

assert(
  'RtlText documents physical LTR ancestor requirement',
  rtlText.includes('physical LTR') || rtlText.includes('physicalStyleDirection'),
);

assert(
  'No forceRTL calls anywhere under app/ or src/',
  !read('app/_layout.tsx').includes('forceRTL') &&
    !fs
      .readdirSync(path.resolve('src'), { recursive: true })
      .map(String)
      .filter((f) => f.endsWith('.ts') || f.endsWith('.tsx'))
      .some((f) => read(path.join('src', f)).includes('I18nManager.forceRTL')),
);

console.log('All RTL architecture checks passed.');
