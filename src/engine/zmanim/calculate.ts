import type { Location } from '@hebcal/core';
import { Zmanim } from '@hebcal/core';

import type { HavdalahMethod } from '@/lib/settingsTypes';

import { formatZmanTime } from './formatTime';
import type { JewishDayZmanim, ZmanimCalculationProfile } from './types';

interface TimedZmanEvents {
  candleLighting?: string;
  havdalah?: string;
}

function assignZman(
  result: JewishDayZmanim,
  key: keyof JewishDayZmanim,
  time: Date | null | undefined,
  location: Location,
): void {
  if (!time) {
    return;
  }

  const formatted = formatZmanTime(time, location);
  if (formatted) {
    result[key] = formatted;
  }
}

export function calculateHalachicZmanim(
  zmanim: Zmanim,
  location: Location,
  profile: ZmanimCalculationProfile,
  timedEvents: TimedZmanEvents,
  havdalahMethod: HavdalahMethod,
  weekday: number,
): JewishDayZmanim {
  const result: JewishDayZmanim = {};

  assignZman(result, 'alotHashachar', zmanim.alotHaShachar(), location);
  assignZman(result, 'sunrise', zmanim.sunrise(), location);

  if (profile === 'magen_avraham') {
    assignZman(result, 'sofZmanShma', zmanim.sofZmanShmaMGA(), location);
    assignZman(result, 'sofZmanTfilla', zmanim.sofZmanTfillaMGA(), location);
    assignZman(result, 'minchaGedola', zmanim.minchaGedolaMGA(), location);
    assignZman(result, 'minchaKetana', zmanim.minchaKetanaMGA(), location);
  } else {
    assignZman(result, 'sofZmanShma', zmanim.sofZmanShma(), location);
    assignZman(result, 'sofZmanTfilla', zmanim.sofZmanTfilla(), location);
    assignZman(result, 'minchaGedola', zmanim.minchaGedola(), location);
    assignZman(result, 'minchaKetana', zmanim.minchaKetana(), location);
  }

  // Erev Pesach deadlines. GRA: 4 / 5 sha'ot zmaniyot from sunrise to sunset.
  // Magen Avraham: 4 / 5 sha'ot zmaniyot from dawn (72 min before sunrise) to nightfall (72 min after sunset).
  if (profile === 'magen_avraham') {
    const dawn = zmanim.sunriseOffset(-72, false);
    const dusk = zmanim.sunsetOffset(72, false);
    if (dawn && dusk) {
      const hourMs = (dusk.getTime() - dawn.getTime()) / 12;
      assignZman(result, 'sofZmanAchilatChametz', new Date(dawn.getTime() + 4 * hourMs), location);
      assignZman(result, 'sofZmanBiurChametz', new Date(dawn.getTime() + 5 * hourMs), location);
    }
  } else {
    const rise = zmanim.seaLevelSunrise?.() ?? zmanim.sunrise();
    const set = zmanim.seaLevelSunset?.() ?? zmanim.sunset();
    if (rise && set) {
      const hourMs = (set.getTime() - rise.getTime()) / 12;
      assignZman(result, 'sofZmanAchilatChametz', new Date(rise.getTime() + 4 * hourMs), location);
      assignZman(result, 'sofZmanBiurChametz', new Date(rise.getTime() + 5 * hourMs), location);
    }
  }

  assignZman(result, 'chatzot', zmanim.chatzot(), location);
  assignZman(result, 'plagHaMincha', zmanim.plagHaMincha(), location);
  assignZman(result, 'sunset', zmanim.sunset(), location);

  if (timedEvents.candleLighting) {
    result.candleLighting = timedEvents.candleLighting;
  }

  if (timedEvents.havdalah) {
    result.havdalah = timedEvents.havdalah;
    result.nightfall = timedEvents.havdalah;
    result.tzeit = timedEvents.havdalah;
    if (weekday === 6) {
      result.motzeiShabbat = timedEvents.havdalah;
    }
  } else if (weekday === 6 && havdalahMethod === 'rabbeinu_tam') {
    assignZman(result, 'motzeiShabbat', zmanim.sunsetOffset(72, false), location);
    if (result.motzeiShabbat) {
      result.nightfall = result.motzeiShabbat;
      result.tzeit = result.motzeiShabbat;
    }
  } else {
    assignZman(result, 'tzeit', zmanim.tzeit(), location);
    if (result.tzeit) {
      result.nightfall = result.tzeit;
      if (weekday === 6) {
        result.motzeiShabbat = result.tzeit;
      }
    }
  }

  return result;
}
