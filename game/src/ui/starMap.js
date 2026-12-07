// The star map: system chart, fuel ring, objectives, jump lanes.
// Aurora Drift — ui/starMap.js
import { UI, glassPanel, button, parchmentPanel, rrect } from './draw.js';
import { fuelRangePx } from '../flight/fuel.js';
import { openLanes } from '../world/galaxy.js';
import { objectiveList } from '../progress/missions.js';
import { atlasCount } from '../progress/atlas.js';
import { CONFIG } from '../core/config.js';

const SCALE = 0.105; // world px -> map px (6400 world -> ~670 map)
const CX = 430, CY = 360; // map centre on screen

function toMap(x, y) {
  return { x: CX + x * SCALE, y: CY + y * SCALE };
}
function toWorld(mx, my) {
  return { x: (mx - CX) / SCALE, y: (my - CY) / SCALE };
}

let pillRects = []; // label pills placed this frame, for de-collision

function labelPill(g, text, x, y, align = 'left') {
  const w = g.measureText(text).width + 10, h = 20;
  let yy = y;
  for (let tries = 0; tries < 4; tries++) {
    const left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    const clash = pillRects.some((r) => left < r.x + r.w + 4 && left + w > r.x - 4 && yy - 14 < r.y + r.h + 4 && yy - 14 + h > r.y - 4);
    if (!clash) break;
    yy += 22;
  }
  const left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  pillRects.push({ x: left, y: yy - 14, w, h });
  g.fillStyle = 'rgba(6,12,18,0.82)';
  rrect(g, left, yy - 14, w, h, 6);
  g.fill();
  g.fillStyle = '#f2e6c9';
  g.textAlign = align;
  g.fillText(text, x, yy);
}

export function drawStarMap(g, state) {
  const W = 1280, H = 720;
  pillRects = [];
  g.save();
  g.fillStyle = '#060c12';
  g.fillRect(0, 0, W, H);

  g.textAlign = 'left';
  g.fillStyle = UI.parchment;
  g.font = 'bold 22px Georgia, serif';
  g.fillText(`STAR CHART — ${state.system.name.toUpperCase()}`, 40, 48);
  g.font = '13px Georgia, serif';
  g.fillStyle = UI.gold;
  g.fillText('Click a planet or shimmer to set a course · Click a lane to jump systems · M / Esc to close', 40, 72);

  const c = toMap(0, 0);
  g.strokeStyle = 'rgba(201,168,106,0.4)';
  g.lineWidth = 1;
  g.beginPath(); g.arc(c.x, c.y, 3050 * SCALE, 0, Math.PI * 2); g.stroke();
  for (const p of state.system.planets) {
    g.strokeStyle = 'rgba(242,230,201,0.16)';
    g.beginPath(); g.arc(c.x, c.y, p.orbitR * SCALE, 0, Math.PI * 2); g.stroke();
  }

  const shipM = toMap(state.ship.x, state.ship.y);
  const rangePx = fuelRangePx(state);
  g.setLineDash([8, 6]);
  g.strokeStyle = 'rgba(232,182,76,0.9)';
  g.lineWidth = 2;
  g.beginPath(); g.arc(shipM.x, shipM.y, rangePx * SCALE, 0, Math.PI * 2); g.stroke();
  g.setLineDash([]);
  g.font = '12px Georgia, serif';
  g.textAlign = 'left';
  labelPill(g, 'fuel range', shipM.x + rangePx * SCALE * 0.62, shipM.y - rangePx * SCALE * 0.62);

  g.fillStyle = state.system.star.core;
  g.beginPath(); g.arc(c.x, c.y, 16, 0, Math.PI * 2); g.fill();
  g.strokeStyle = state.system.star.glow;
  g.lineWidth = 2;
  g.beginPath(); g.arc(c.x, c.y, 22, 0, Math.PI * 2); g.stroke();
  g.font = '12px Georgia, serif';
  labelPill(g, state.system.star.label, c.x + 28, c.y + 4, 'left');

  g.textAlign = 'left';
  for (const [i, p] of state.system.planets.entries()) {
    const m = toMap(p.x, p.y);
    const radius = Math.max(5, p.radius * SCALE * 1.6);
    g.fillStyle = p.palette[0];
    g.beginPath(); g.arc(m.x, m.y, radius, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(242,230,201,0.7)';
    g.lineWidth = 1;
    g.beginPath(); g.arc(m.x, m.y, radius + 1.5, 0, Math.PI * 2); g.stroke();
    g.font = '12px Georgia, serif';
    // label outward from the star, so neighbours on different orbits never
    // stack their names on each other; the pill pass above catches the rest
    const ang = Math.atan2(p.y, p.x);
    labelPill(g, p.name, m.x + Math.cos(ang) * (radius + 18), m.y + Math.sin(ang) * (radius + 18), 'center');
    state.mapHits.push({ x: m.x, y: m.y, r: 16, action: 'nav', data: { x: p.x, y: p.y, label: p.name } });
  }

  for (const a of state.system.anomalies) {
    if (a.hidden && !state.upgrades.includes('scanner')) continue;
    const m = toMap(a.x, a.y);
    if (a.discovered) {
      g.fillStyle = UI.gold;
      g.beginPath(); g.arc(m.x, m.y, 4, 0, Math.PI * 2); g.fill();
      g.font = '12px Georgia, serif';
      labelPill(g, a.label, m.x + 8, m.y + 4);
    } else {
      const pulse = 3 + Math.sin(state.playSeconds * 3 + a.seed) * 1.5;
      g.strokeStyle = UI.teal;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(m.x, m.y - pulse - 3); g.lineTo(m.x + pulse + 3, m.y);
      g.lineTo(m.x, m.y + pulse + 3); g.lineTo(m.x - pulse - 3, m.y);
      g.closePath(); g.stroke();
      if (a.progress > 0) {
        g.font = '12px Georgia, serif';
        labelPill(g, `${Math.floor(a.progress * 100)}%`, m.x + 8, m.y + 4);
      }
    }
    state.mapHits.push({ x: m.x, y: m.y, r: 16, action: 'nav', data: { x: a.x, y: a.y, label: a.label } });
  }

  if (state.system.station) {
    const st = state.system.station;
    const m = toMap(st.x, st.y);
    g.fillStyle = UI.parchment;
    g.fillRect(m.x - 5, m.y - 5, 10, 10);
    g.strokeStyle = UI.gold; g.lineWidth = 1.5;
    g.strokeRect(m.x - 8, m.y - 8, 16, 16);
    g.font = '12px Georgia, serif';
    labelPill(g, st.name, m.x - 12, m.y + 4, 'right');
    state.mapHits.push({ x: m.x, y: m.y, r: 16, action: 'nav', data: { x: st.x, y: st.y, label: st.name } });
  }

  g.save();
  g.translate(shipM.x, shipM.y);
  g.rotate(state.ship.angle + Math.PI / 2);
  g.fillStyle = '#ffffff';
  g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 7); g.lineTo(-6, 7); g.closePath(); g.fill();
  g.restore();

  // nav target
  if (state.navTarget) {
    const t = toMap(state.navTarget.x, state.navTarget.y);
    g.setLineDash([4, 5]);
    g.strokeStyle = 'rgba(127,212,192,0.8)';
    g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(shipM.x, shipM.y); g.lineTo(t.x, t.y); g.stroke();
    g.setLineDash([]);
    g.strokeStyle = UI.teal;
    g.beginPath(); g.arc(t.x, t.y, 7, 0, Math.PI * 2); g.stroke();
    g.font = '12px Georgia, serif';
    labelPill(g, state.navTarget.label || 'Course set', t.x + 10, t.y + 20);
    const d = Math.hypot(state.navTarget.x - state.ship.x, state.navTarget.y - state.ship.y);
    labelPill(g, `${Math.floor(d)}u`, t.x + 10, t.y + 38);
  }

  parchmentPanel(g, 880, 100, 360, 520);
  g.textAlign = 'left';
  g.fillStyle = UI.ink;
  g.font = 'bold 16px Georgia, serif';
  g.fillText('SURVEY OBJECTIVES', 904, 132);
  const objs = objectiveList(state);
  objs.forEach((o, i) => {
    g.font = '13px Georgia, serif';
    g.fillStyle = o.done ? '#4a7a3a' : UI.inkSoft;
    g.fillText(`${o.done ? '✓' : '○'}  ${o.text}`, 904, 160 + i * 24);
  });
  g.fillStyle = UI.ink;
  g.font = 'bold 16px Georgia, serif';
  g.fillText('JUMP LANES', 904, 320);
  const count = atlasCount(state);
  const lanes = openLanes(state.galaxy, count, state.ship.fuel)
    .filter((lane) => lane.from === state.systemIndex);
  lanes.forEach((lane, i) => {
    const y = 340 + i * 74;
    const target = state.galaxy.systems[lane.to];
    g.font = '13px Georgia, serif';
    g.fillStyle = UI.ink;
    g.fillText(`${lane.name} → ${target.name}`, 904, y);
    g.font = '12px Georgia, serif';
    g.fillStyle = UI.inkSoft;
    if (!lane.open) g.fillText(`Needs ${lane.need} discoveries (${count}/${lane.need})`, 904, y + 18);
    else if (!lane.affordable) g.fillText(`Needs ${lane.fuel} fuel — refuel first`, 904, y + 18);
    else g.fillText(`${lane.fuel} fuel · 2 hrs — ready`, 904, y + 18);
    button(g, state, 904, y + 26, 150, 30, lane.open && lane.affordable ? `Jump → ${target.name}` : 'Locked',
      { disabled: !(lane.open && lane.affordable), action: 'jump', data: { lane } });
  });

  g.fillStyle = UI.ink;
  g.font = 'bold 16px Georgia, serif';
  g.fillText('ATLAS & MILESTONES', 904, 496);
  g.font = '13px Georgia, serif';
  g.fillStyle = UI.inkSoft;
  const scanner = state.upgrades.includes('scanner');
  const sling = state.upgrades.includes('sling');
  g.fillText(`${scanner ? '✓ ' : ''}Deep Scanner — 4 discoveries (${Math.min(count, 4)}/4)`, 904, 518);
  g.fillText(`${sling ? '✓ ' : ''}Sling Drive — 9 discoveries (${Math.min(count, 9)}/9)`, 904, 540);
  g.fillText(`Relic Shards — ${state.atlas.relics}/3`, 904, 562);
  g.font = '12px Georgia, serif';
  g.fillText(`Atlas ${count}/${CONFIG.atlasTotal} · Relics ${state.atlas.relics}/3`, 904, 590);
  g.fillText(`⬡ ${state.resources.credits}   ·   UPGRADES ${state.upgrades.length}/5 — shop at Port Aurora`, 904, 610);

  button(g, state, 40, H - 56, 120, 36, 'Close map', { action: 'close-map' });
  g.restore();
}
