// Missions: the current objective, so the player always knows the next move.
// Aurora Drift — progress/missions.js
import { CONFIG } from '../core/config.js';

/** The current objective line for the HUD. */
export function currentObjective(state) {
  const n = state.atlas.discovered.length;
  if (state.screen === 'victory') return 'Atlas complete — the Veiled Reach is charted.';
  if (n >= CONFIG.atlasTotal) {
    return state.systemIndex === 0
      ? 'Atlas complete — dock at Port Aurora to finish the survey.'
      : 'Atlas complete — jump home and dock at Port Aurora.';
  }
  if (n < CONFIG.lane2Need) return `Survey anomalies: ${n}/${CONFIG.lane2Need} to open the Ember Lane.`;
  if (n < CONFIG.lane3Need) return `Survey anomalies: ${n}/${CONFIG.lane3Need} to open the Veil Lane.`;
  return `Complete the Atlas: ${n}/${CONFIG.atlasTotal} discoveries.`;
}

/** Short checklist shown on the star map. */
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
