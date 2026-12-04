// Cards & panels: the discovery moment and the station shop.
// Aurora Drift — ui/cards.js
import { UI, parchmentPanel, button, bar } from './draw.js';
import { UPGRADES, ownedUpgrades } from '../progress/upgrades.js';
import { CONFIG } from '../core/config.js';

/** The discovery moment: a painted card + journal entry. */
export function drawDiscoveryCard(g, state) {
  const d = state.lastDiscovery;
  if (!d) return;
  const a = d.anomaly;
  const W = 1280, H = 720;
  g.save();
  g.fillStyle = 'rgba(6,12,18,0.72)';
  g.fillRect(0, 0, W, H);

  const pw = 560, ph = 470, px = (W - pw) / 2, py = (H - ph) / 2;
  parchmentPanel(g, px, py, pw, ph);

  // painted medallion: the anomaly as a small watercolour disc
  const cx = W / 2, cy = py + 92;
  const colors = { derelict: '#b0713c', signal: '#7fd4c0', ruin: '#c9a86a', bloom: '#8ab84a', monolith: '#3a2a4e', cache: '#e8b64c', vent: '#8ab8e8', choir: '#c98aff', relic: '#ffd76a', husk: '#8a7a5a', beacon: '#e86a5a', garden: '#7fd4c0' };
  const col = colors[a.type] || '#e8b64c';
  const grad = g.createRadialGradient(cx - 18, cy - 18, 6, cx, cy, 58);
  grad.addColorStop(0, '#fff6dd');
  grad.addColorStop(0.4, col);
  grad.addColorStop(1, '#2a2118');
  g.fillStyle = grad;
  g.beginPath(); g.arc(cx, cy, 58, 0, Math.PI * 2); g.fill();
  g.strokeStyle = UI.goldDim; g.lineWidth = 2;
  g.beginPath(); g.arc(cx, cy, 58, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(255,246,221,0.8)';
  g.beginPath(); g.arc(cx, cy, 66, 0, Math.PI * 2); g.stroke();

  // silhouette of the thing itself, by family — the card shows the find, not a ball
  const family = { derelict: 'rect', ruin: 'rect', monolith: 'rect', husk: 'rect', cache: 'diamond', relic: 'diamond', beacon: 'diamond', bloom: 'circles', garden: 'circles', vent: 'circles', choir: 'circles', signal: 'waves' }[a.type] || 'diamond';
  g.fillStyle = 'rgba(255,246,221,0.9)';
  g.strokeStyle = 'rgba(255,246,221,0.9)';
  g.lineWidth = 3;
  if (family === 'rect') {
    g.fillRect(cx - 12, cy - 30, 24, 60);
    g.fillRect(cx + 16, cy - 12, 12, 30);
  } else if (family === 'diamond') {
    g.beginPath(); g.moveTo(cx, cy - 32); g.lineTo(cx + 24, cy); g.lineTo(cx, cy + 32); g.lineTo(cx - 24, cy); g.closePath(); g.fill();
  } else if (family === 'circles') {
    g.beginPath(); g.arc(cx - 16, cy + 8, 12, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(cx + 14, cy + 10, 10, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(cx, cy - 16, 13, 0, Math.PI * 2); g.fill();
  } else { // waves: a signal rippling outward
    for (let r = 10; r <= 30; r += 10) {
      g.beginPath(); g.arc(cx, cy, r, -0.6, 0.6); g.stroke();
    }
    g.beginPath(); g.arc(cx, cy, 5, 0, Math.PI * 2); g.fill();
  }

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

  // blurb, wrapped
  g.font = '14px Georgia, serif';
  g.fillStyle = UI.ink;
  wrapText(g, a.blurb, cx, py + 258, pw - 120, 20);

  // rewards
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
  g.fillText(`Atlas ${d.count} / ${d.atlasTotal} discoveries`, cx, py + 384);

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

  // services row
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
  for (const u of UPGRADES) {
    const owned = state.upgrades.includes(u.id);
    y += 44;
    g.font = 'bold 14px Georgia, serif';
    g.fillStyle = owned ? '#4a7a3a' : UI.ink;
    g.fillText(`${owned ? '✓ ' : ''}${u.name}`, px + 30, y);
    g.font = '13px Georgia, serif';
    g.fillStyle = UI.inkSoft;
    g.fillText(u.desc, px + 30, y + 17);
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
