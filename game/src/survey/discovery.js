// Discoveries: what happens the moment a scan completes — the "discovery moment".
// Aurora Drift — survey/discovery.js
import { CONFIG } from '../core/config.js';
import { sfxDiscovery } from '../core/audio.js';
import { addLog } from './journal.js';

/** Milestone unlocks granted by discovery count (not by specific anomaly). */
export function milestoneFor(count) {
  if (count === 4) return { id: 'scanner', text: 'Deep Scanner online — hidden anomalies now appear on the scope.' };
  if (count === 9) return { id: 'sling', text: 'Sling Drive calibrated — gravity assists now add speed near planets.' };
  return null;
}

/**
 * Complete a discovery: mark it, pay rewards, log it, open the discovery card.
 * Returns the discovery record for the card UI.
 */
export function completeDiscovery(state, anomaly) {
  anomaly.discovered = true;
  anomaly.progress = 1;
  state.atlas.discovered.push(anomaly.id);
  const res = state.resources;
  if (anomaly.reward.credits) res.credits += anomaly.reward.credits;
  if (anomaly.reward.ore) res.ore += anomaly.reward.ore;
  if (anomaly.reward.data) res.data += anomaly.reward.data;
  if (anomaly.type === 'relic') state.atlas.relics++;
  addLog(state, `Discovered: ${anomaly.label} — ${anomaly.name}`);
  const count = state.atlas.discovered.length;
  const milestone = milestoneFor(count);
  if (milestone && !state.upgrades.includes(milestone.id)) {
    state.upgrades.push(milestone.id);
    addLog(state, milestone.text);
  }
  // Lane openings are checked live (openLanes), but log the moment they open.
  if (count === CONFIG.lane2Need) addLog(state, 'Ember Lane open — the Ember Belt is within reach.');
  if (count === CONFIG.lane3Need) addLog(state, 'Veil Lane open — the Veiled Reach awaits.');
  sfxDiscovery();
  state.lastDiscovery = {
    anomaly: { ...anomaly },
    count,
    milestone: milestone ? milestone.text : null,
    atlasTotal: CONFIG.atlasTotal,
  };
  state.screen = 'discovery';
  return state.lastDiscovery;
}

/** True when the Atlas is complete (12 discoveries). */
export function atlasComplete(state) {
  return state.atlas.discovered.length >= CONFIG.atlasTotal;
}
