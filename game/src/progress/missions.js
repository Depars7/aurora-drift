// Aurora Drift — progress/missions.js
import { CONFIG } from '../core/config.js';
import { solsLeft } from '../core/time.js';

export function currentObjective(state) {
  const n = state.atlas.discovered.length;
  const dl = state.deadline || { sol: 5 };
  const left = solsLeft(state.clock, dl.sol);
  if (state.screen === 'victory') return 'Atlas complete — the Veiled Reach is charted.';
  if (n >= CONFIG.atlasTotal) {
    return state.systemIndex === 0
      ? 'Atlas complete — dock at Port Aurora to finish the survey.'
      : 'Atlas complete — jump home and dock at Port Aurora.';
  }
  const steps = [[CONFIG.lane2Need, 'Ember Lane'], [4, 'Deep Scanner'], [CONFIG.lane3Need, 'Veil Lane'], [9, 'Sling Drive'], [CONFIG.atlasTotal, 'Atlas']];
  const nx = steps.find(([t]) => n < t);
  const next = `${nx[1]} at ${nx[0]}`;
  const tail = left <= 1
    ? ` · RETURN BY SOL ${dl.sol} — ${left.toFixed(1)} sols left!`
    : ` · Return by Sol ${dl.sol}`;
  return `Atlas ${Math.min(n, CONFIG.atlasTotal)}/${CONFIG.atlasTotal} · ${next}${tail}`;
}

export function objectiveList(state) {
  const n = state.atlas.discovered.length;
  return [
    { done: n >= CONFIG.lane2Need, text: `Open the Ember Lane (${Math.min(n, CONFIG.lane2Need)}/${CONFIG.lane2Need})` },
    { done: state.upgrades.includes('scanner'), text: 'Deep Scanner (4 discoveries)' },
    { done: n >= CONFIG.lane3Need, text: `Open the Veil Lane (${Math.min(n, CONFIG.lane3Need)}/${CONFIG.lane3Need})` },
    { done: state.upgrades.includes('sling'), text: 'Sling Drive (9 discoveries)' },
    { done: n >= CONFIG.atlasTotal, text: `Complete the Atlas (${Math.min(n, CONFIG.atlasTotal)}/${CONFIG.atlasTotal})` },
    { done: state.screen === 'victory', text: 'Return home to Port Aurora' },
  ];
}
