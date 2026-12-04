// Resources: fuel, hull (on the ship), ore, data, credits. Plain numbers, one place.
// Aurora Drift — progress/resources.js
import { CONFIG } from '../core/config.js';
import { orePrice } from './upgrades.js';

export function createResources() {
  return { ore: 0, data: 0, credits: 40 };
}

/** Sell all ore at a station (Ore Press doubles the price). Returns credits earned. */
export function sellOre(state) {
  const earned = state.resources.ore * orePrice(state);
  state.resources.credits += earned;
  state.resources.ore = 0;
  return earned;
}

/** Buy fuel at a station — as much as the credits allow (partial is fine). Returns fuel actually bought. */
export function buyFuel(state, amount) {
  let want = Math.min(amount, state.ship.fuelMax - state.ship.fuel);
  if (want <= 0) return 0;
  const afford = Math.floor(state.resources.credits / CONFIG.refuelPrice);
  want = Math.min(want, afford);
  if (want <= 0) return 0;
  const cost = Math.ceil(want * CONFIG.refuelPrice);
  state.resources.credits -= cost;
  state.ship.fuel += want;
  return want;
}

/** Repair hull at a station — as much as the credits allow. Returns hull actually repaired. */
export function repairHull(state, amount) {
  let want = Math.min(amount, state.ship.hullMax - state.ship.hull);
  if (want <= 0) return 0;
  const afford = Math.floor(state.resources.credits / CONFIG.repairPrice);
  want = Math.min(want, afford);
  if (want <= 0) return 0;
  const cost = Math.ceil(want * CONFIG.repairPrice);
  state.resources.credits -= cost;
  state.ship.hull += want;
  return want;
}
