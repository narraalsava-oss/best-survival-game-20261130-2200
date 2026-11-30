// The day-night clock and the weather. Daylight is 1 in full day and 0 in
// full night, easing through dawn and dusk; rain is a seeded event that
// darkens the vale and patters on the ground while it lasts.
import { DAY_LENGTH, DAYLIGHT_SECONDS, TWILIGHT_SECONDS } from './config.js';

/** 1 at noon, 0 at midnight, easing over the twilight seconds. */
export function daylightAt(timeOfDay) {
  const t = ((timeOfDay % DAY_LENGTH) + DAY_LENGTH) % DAY_LENGTH;
  if (t < DAYLIGHT_SECONDS - TWILIGHT_SECONDS) return 1;
  if (t < DAYLIGHT_SECONDS) return 1 - (t - (DAYLIGHT_SECONDS - TWILIGHT_SECONDS)) / TWILIGHT_SECONDS;
  if (t < DAY_LENGTH - TWILIGHT_SECONDS) return 0;
  return (t - (DAY_LENGTH - TWILIGHT_SECONDS)) / TWILIGHT_SECONDS;
}

export function isNight(timeOfDay) {
  return daylightAt(timeOfDay) < 0.5;
}

export function timeLabel(timeOfDay) {
  const t = ((timeOfDay % DAY_LENGTH) + DAY_LENGTH) % DAY_LENGTH;
  if (t < DAYLIGHT_SECONDS - TWILIGHT_SECONDS) return 'Day';
  if (t < DAYLIGHT_SECONDS) return 'Dusk';
  if (t < DAY_LENGTH - TWILIGHT_SECONDS) return 'Night';
  return 'Dawn';
}

/**
 * Plan the rain for the run: each day has a seeded chance of one shower.
 * The plan is a list of {start, end} in absolute seconds.
 */
export function planRain(random, days) {
  const showers = [];
  for (let day = 0; day < days; day += 1) {
    if (random.next() < 0.45) {
      const start = day * DAY_LENGTH + random.range(8, 55);
      showers.push({ start, end: start + random.range(18, 34) });
    }
  }
  return showers;
}

export function rainingAt(showers, time) {
  for (let i = 0; i < showers.length; i += 1) {
    if (time >= showers[i].start && time < showers[i].end) return showers[i];
  }
  return null;
}
