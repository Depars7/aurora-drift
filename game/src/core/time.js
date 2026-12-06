// Mission clock: sols and hours. Time is a resource — flares arrive on schedule.
// Aurora Drift — core/time.js
import { CONFIG } from './config.js';

/** Mission time state. */
export function createClock() {
  return { sol: 1, hour: 8, minute: 0, totalHours: 8 };
}

/** Advance the clock by dt seconds of play. */
export function tickClock(clock, dt) {
  const hours = dt / CONFIG.secondsPerHour;
  clock.totalHours += hours;
  clock.minute += (hours % 1) * 60;
  const whole = Math.floor(hours) + Math.floor(clock.minute / 60);
  clock.minute %= 60;
  clock.hour += whole;
  while (clock.hour >= 24) { clock.hour -= 24; clock.sol += 1; }
}

/** Add whole hours (jumps, rescues). */
export function addHours(clock, h) {
  clock.totalHours += h;
  clock.hour += h;
  while (clock.hour >= 24) { clock.hour -= 24; clock.sol += 1; }
}

export function clockLabel(clock) {
  const hh = String(clock.hour).padStart(2, '0');
  const mm = String(Math.floor(clock.minute)).padStart(2, '0');
  return `SOL ${clock.sol} · ${hh}:${mm}`;
}

/** Sols left until the end of `deadlineSol` (fractional, from the clock). */
export function solsLeft(clock, deadlineSol) {
  const frac = (clock.hour * 60 + clock.minute) / 1440;
  return Math.max(0, (deadlineSol - clock.sol) + (1 - frac));
}
