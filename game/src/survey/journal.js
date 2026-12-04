// The discovery journal: a running log of what was found, shown in the HUD.
// Aurora Drift — survey/journal.js
export function createJournal() {
  return { entries: [] };
}

/** Add a log line with the mission clock. Keeps the last 40. */
export function addLog(state, text) {
  const clock = state.clock;
  const hh = String(clock.hour).padStart(2, '0');
  const mm = String(Math.floor(clock.minute)).padStart(2, '0');
  state.journal.entries.push({ sol: clock.sol, time: `${hh}:${mm}`, text });
  if (state.journal.entries.length > 40) state.journal.entries.shift();
}

/** Last n entries, newest last (for the HUD). */
export function recentLog(state, n = 3) {
  return state.journal.entries.slice(-n);
}
