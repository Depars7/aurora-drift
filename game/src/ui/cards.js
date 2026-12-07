// Aurora Drift — ui/cards.js
import { UI, parchmentPanel, button, bar } from './draw.js';
import { UPGRADES, ownedUpgrades, orePrice } from '../progress/upgrades.js';
import { fuelMax, hullMax } from '../flight/ship.js';
import { fuelRangePx } from '../flight/fuel.js';
import { paintAnomalySprite } from '../render/planetPaint.js';
import { CONFIG } from '../core/config.js';

/** The discovery moment: a painted card + journal entry. */export function drawDiscoveryCard(g, state) {
  const d = state.lastDiscovery;
  if (!d) return;
  const a = d.anomaly;
  const W = 1280, H = 720;
  g.save();
  g.fillStyle = 'rgba(6,12,18,0.72)';
  g.fillRect(0, 0, W, H);

  const pw = 560, ph = 470, px = (W - pw) / 2, py = (H - ph) / 2;
  parchmentPanel(g, px, py, pw, ph);

  const cx = W / 2, cy = py + 92;
  const sprite = paintAnomalySprite(a.type, a.seed);
  g.save();
  g.beginPath(); g.arc(cx, cy, 64, 0, Math.PI * 2); g.clip();
  // flat dark ground, no gold wash: the sprite itself is the evidence, and
  // a radial glow is what made every discovery read as a generic gold ball
  g.fillStyle = '#14242e';
  g.fillRect(cx - 64, cy - 64, 128, 128);
  g.drawImage(sprite, cx - 112, cy - 112, 224, 224);
  g.restore();
  g.strokeStyle = UI.goldDim; g.lineWidth = 2;
  g.beginPath(); g.arc(cx, cy, 64, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(255,246,221,0.8)';
  g.beginPath(); g.arc(cx, cy, 72, 0, Math.PI * 2); g.stroke();

  g.textAlign = 'center';
  g.fillStyle = UI.goldDim;
  g.font = 'bold 13px Georgia, serif';
  g.fillText('✦  DISCOVERY  ✦', cx, py + 172);
  g.fillStyle = UI.ink;
  g.font = 'bold 26px Georgia, serif';
  g.fillText(a.label, cx, py + 204);
  g.font = 'italic 15px Georgia, serif';
  g.fillStyle = UI.inkSoft;
  g.fillText(a.name, cx, py + 228);

  g.font = '14px Georgia, serif';
  g.fillStyle = UI.ink;
  wrapText(g, a.blurb, cx, py + 258, pw - 120, 20);

  const parts = [];
  if (a.reward.credits) parts.push(`+${a.reward.credits} credits`);
  if (a.reward.ore) parts.push(`+${a.reward.ore} ore`);
  if (a.reward.data) parts.push(`+${a.reward.data} data`);
  g.font = 'bold 15px Georgia, serif';
  g.fillStyle = '#4a7a3a';
  g.fillText(parts.join('   ·   '), cx, py + 330);

  if (d.milestone) {
    g.font = 'italic 14px Georgia, serif';
    g.fillStyle = '#7a5a1a';
    g.fillText(d.milestone, cx, py + 356);
  }
  g.font = '13px Georgia, serif';
  g.fillStyle = UI.inkSoft;
  // the discovery is evidence of progress: say what it unlocks next
  const nextUp = [[4, 'Deep Scanner'], [9, 'Sling Drive']].find(([t]) => d.count < t);
  const atlasLine = nextUp
    ? `Atlas ${Math.min(d.count, d.atlasTotal)} / ${d.atlasTotal} — ${nextUp[0] - d.count} more to ${nextUp[1]}`
    : `Atlas ${Math.min(d.count, d.atlasTotal)} / ${d.atlasTotal} discoveries`;
  g.fillText(atlasLine, cx, py + 384);

  button(g, state, cx - 90, py + ph - 58, 180, 40, 'Continue  ⏎', { action: 'close-discovery' });
  g.restore();
}

function wrapText(g, text, cx, y, maxW, lh) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (g.measureText(test).width > maxW && line) {
      g.fillText(line, cx, yy);
      line = w;
      yy += lh;
    } else line = test;
  }
  g.fillText(line, cx, yy);
}

/** Station shop: refuel, repair, sell ore, buy upgrades. */
export function drawStationPanel(g, state) {
  const W = 1280, H = 720;
  g.save();
  g.fillStyle = 'rgba(6,12,18,0.72)';
  g.fillRect(0, 0, W, H);
  const pw = 620, ph = 540, px = (W - pw) / 2, py = (H - ph) / 2;
  parchmentPanel(g, px, py, pw, ph);

  const st = state.system.station;
  g.textAlign = 'center';
  g.fillStyle = UI.ink;
  g.font = 'bold 24px Georgia, serif';
  g.fillText(st.name.toUpperCase(), W / 2, py + 40);
  g.font = 'italic 13px Georgia, serif';
  g.fillStyle = UI.inkSoft;
  g.fillText(st.stationKind === 'home' ? 'Home port — the survey began here.' : 'A lonely relay, glad of company.', W / 2, py + 62);

  g.textAlign = 'left';
  let y = py + 96;
  const res = state.resources;
  g.font = 'bold 14px Georgia, serif';
  g.fillStyle = UI.ink;
  g.fillText(`Credits ⬡ ${res.credits}    Ore ${res.ore}    Data ${res.data}`, px + 30, y);
  y += 30;

  const services = [
    { action: 'refuel', label: `Refuel (${Math.ceil((state.ship.fuelMax - state.ship.fuel) * CONFIG.refuelPrice)}⬡)`, disabled: state.ship.fuel >= state.ship.fuelMax || res.credits < 1 },
    { action: 'repair', label: `Repair hull (${Math.ceil((state.ship.hullMax - state.ship.hull) * CONFIG.repairPrice)}⬡)`, disabled: state.ship.hull >= state.ship.hullMax || res.credits < 1 },
    { action: 'sell', label: `Sell ore (+${res.ore * (state.upgrades.includes('cargo') ? 6 : 3)}⬡)`, disabled: res.ore <= 0 },
  ];
  services.forEach((s, i) => {
    button(g, state, px + 30 + i * 195, y, 180, 34, s.label, { disabled: s.disabled, action: s.action });
  });
  y += 58;

  g.font = 'bold 15px Georgia, serif';
  g.fillStyle = UI.ink;
  g.fillText('SHIP UPGRADES', px + 30, y);
  y += 8;
  // what this upgrade does to YOUR ship, in numbers you can check
  const effect = (u) => {
    if (u.id === 'tank') return `(${fuelMax(state)} → ${fuelMax(state) + 40} max fuel)`;
    if (u.id === 'hull') return `(${hullMax(state)} → ${hullMax(state) + 50} max hull)`;
    if (u.id === 'engine') return `(${Math.round(fuelRangePx(state))}u → ${Math.round(fuelRangePx(state) * 1.15)}u range)`;
    if (u.id === 'cargo') return `(${orePrice(state)}⬡ → 6⬡ per ore)`;
    if (u.id === 'shield') return `(flares & radiation: harmful → immune)`;
    return '';
  };
  for (const u of UPGRADES) {
    const owned = state.upgrades.includes(u.id);
    y += 44;
    g.font = 'bold 14px Georgia, serif';
    g.fillStyle = owned ? '#4a7a3a' : UI.ink;
    g.fillText(`${owned ? '✓ ' : ''}${u.name}`, px + 30, y);
    g.font = '13px Georgia, serif';
    g.fillStyle = UI.inkSoft;
    g.fillText(`${u.desc} ${effect(u)}`, px + 30, y + 17);
    button(g, state, px + pw - 150, y - 12, 120, 30, owned ? 'Owned' : `${u.cost} ⬡`,
      { disabled: owned || res.credits < u.cost, action: 'buy', data: { id: u.id } });
  }
  y += 52;
  g.font = '13px Georgia, serif';
  g.fillStyle = UI.inkSoft;
  const ownedNames = ownedUpgrades(state).map((u) => u.name).join(', ') || 'none yet';
  g.fillText(`Installed: ${ownedNames}`, px + 30, y);

  button(g, state, W / 2 - 80, py + ph - 56, 160, 38, 'Undock  ⏎', { action: 'undock' });
  g.restore();
}
