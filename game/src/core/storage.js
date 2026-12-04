// Save / load through localStorage, guarded: a failed store never breaks the game.
// Aurora Drift — core/storage.js
const KEY = 'aurora-drift-save-v1';

/** Serialize the saveable slice of state. Pure data only. */
export function serializeSave(state) {
  return {
    version: 1,
    seed: state.seed,
    systemIndex: state.systemIndex,
    ship: {
      x: state.ship.x, y: state.ship.y, vx: state.ship.vx, vy: state.ship.vy,
      angle: state.ship.angle, fuel: state.ship.fuel, hull: state.ship.hull,
    },
    resources: { ...state.resources },
    upgrades: [...state.upgrades],
    discovered: [...state.atlas.discovered],
    clock: { ...state.clock },
    log: state.journal.entries.slice(-20),
    playSeconds: state.playSeconds,
  };
}

/** Write a save. Returns true on success, false when storage is unavailable. */
export function saveGame(state) {
  try {
    const store = globalThis.localStorage;
    if (!store) return false;
    store.setItem(KEY, JSON.stringify(serializeSave(state)));
    return true;
  } catch {
    return false;
  }
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** Strict shape check: a save that fails this is corrupt and must not be trusted.
 * applySave() trusts every field, so anything unvalidated here can throw inside
 * the frame loop and kill the game — a corrupt save must be discarded, never loaded. */
function validSave(data) {
  if (!data || typeof data !== 'object' || data.version !== 1) return false;
  if (!isNum(data.seed)) return false;
  if (!Number.isInteger(data.systemIndex) || data.systemIndex < 0 || data.systemIndex > 2) return false;
  const s = data.ship;
  if (!s || typeof s !== 'object') return false;
  if (!isNum(s.x) || !isNum(s.y) || !isNum(s.vx) || !isNum(s.vy) ||
      !isNum(s.angle) || !isNum(s.fuel) || !isNum(s.hull)) return false;
  const r = data.resources;
  if (!r || typeof r !== 'object' || !isNum(r.credits) || !isNum(r.ore) || !isNum(r.data)) return false;
  if (!Array.isArray(data.upgrades) || !data.upgrades.every((u) => typeof u === 'string')) return false;
  if (!Array.isArray(data.discovered) || !data.discovered.every((d) => typeof d === 'string')) return false;
  const c = data.clock;
  if (!c || typeof c !== 'object' || !isNum(c.sol) || !isNum(c.hour) ||
      !isNum(c.minute) || !isNum(c.totalHours)) return false;
  if (data.playSeconds !== undefined && !isNum(data.playSeconds)) return false;
  if (data.log !== undefined && !Array.isArray(data.log)) return false;
  return true;
}

/** Read a save. Returns the parsed object or null. A corrupt save is deleted
 * so the title screen never offers a Continue that can only crash. */
export function loadSave() {
  try {
    const store = globalThis.localStorage;
    if (!store) return null;
    const raw = store.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!validSave(data)) { clearSave(); return null; }
    return data;
  } catch {
    return null;
  }
}

/** True when a save exists (title screen "Continue"). */
export function hasSave() {
  return loadSave() !== null;
}

/** Remove the save (new game / after victory). */
export function clearSave() {
  try { globalThis.localStorage?.removeItem(KEY); } catch { /* ignore */ }
}
