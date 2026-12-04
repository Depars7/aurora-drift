// Upgrades bought at stations. Each one changes how the ship flies or scans.
// Aurora Drift — progress/upgrades.js
export const UPGRADES = [
  { id: 'tank', name: 'Extended Tanks', cost: 120, desc: '+40 max fuel. Fly further between stops.' },
  { id: 'engine', name: 'Ion Thrusters', cost: 150, desc: '+35% thrust and +15% fuel range.' },
  { id: 'hull', name: 'Ablative Plating', cost: 100, desc: '+50 max hull. Rocks hurt less.' },
  { id: 'shield', name: 'Storm Shield', cost: 200, desc: 'Immune to radiation and solar flares.' },
  { id: 'cargo', name: 'Ore Press', cost: 90, desc: 'Ore sells for double at stations.' },
];
// Granted by discoveries, never bought:
export const MILESTONE_UPGRADES = [
  { id: 'scanner', name: 'Deep Scanner', desc: 'Hidden anomalies appear on the scope.' },
  { id: 'sling', name: 'Sling Drive', desc: 'Gravity assists add speed near planets.' },
];

export function upgradeById(id) {
  return UPGRADES.find((u) => u.id === id) || MILESTONE_UPGRADES.find((u) => u.id === id) || null;
}

export function ownedUpgrades(state) {
  return [...UPGRADES, ...MILESTONE_UPGRADES].filter((u) => state.upgrades.includes(u.id));
}

/** Buy an upgrade. Returns 'ok' | 'owned' | 'poor'. */
export function buyUpgrade(state, id) {
  const def = UPGRADES.find((u) => u.id === id);
  if (!def) return 'unknown';
  if (state.upgrades.includes(id)) return 'owned';
  if (state.resources.credits < def.cost) return 'poor';
  state.resources.credits -= def.cost;
  state.upgrades.push(id);
  if (id === 'tank') state.ship.fuelMax = state.ship.fuelMax + 40;
  if (id === 'hull') state.ship.hullMax = state.ship.hullMax + 50;
  return 'ok';
}

/** Ore price with the Ore Press. */
export function orePrice(state) {
  return state.upgrades.includes('cargo') ? 6 : 3;
}
