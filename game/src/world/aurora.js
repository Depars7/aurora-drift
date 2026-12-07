// Aurora: sky curtain + rideable veil.
const DX = 0.819, DY = 0.574, HALF_WIDTH = 650;
export function inAuroraVeil(s) { return s.systemIndex === 2 && Math.abs(-DY * s.ship.x + DX * s.ship.y) < HALF_WIDTH; }
export function auroraSpeedMult(state) { return inAuroraVeil(state) ? 1.6 : 1; }
export function tickAurora(state, dt) {
  const riding = inAuroraVeil(state);
  state.auroraRiding = riding;
  if (!riding || !state.ship.thrusting) return;
  const ship = state.ship, speed = Math.hypot(ship.vx, ship.vy) || 1;
  const color = Math.floor(state.playSeconds * 4) % 2 ? '150,90,255' : '127,212,192';
  state.particles.push({ x: ship.x - (ship.vx / speed) * 18, y: ship.y - (ship.vy / speed) * 18, vx: (Math.random() - 0.5) * 12, vy: (Math.random() - 0.5) * 12, life: 0.7, maxLife: 0.7, size: 2.5, color });
}
export function drawAurora(g, state) {
  const t = state.playSeconds, base = [0.38, 0.45, 0.6][state.systemIndex] ?? 0.38;
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let c = 0; c < 3; c++) {
    const cx = 210 + c * 430 + Math.sin(t * 0.1 + c * 2.2) * 46;
    const w = 150 + c * 36, top = 8 + c * 14, bot = 250 + c * 40;
    const grad = g.createLinearGradient(0, top, 0, bot);
    // feathered top and bottom: the curtain dissolves instead of ending
    // in a hard band, and teal leads — violet is only a mid accent
    [[0, '45,212,191', 0], [0.2, '45,212,191', 0.55], [0.6, '150,90,255', 0.7], [1, '120,255,170', 0]].forEach(([o, col, m]) => grad.addColorStop(o, `rgba(${col},${base * m})`));
    g.fillStyle = grad;
    g.beginPath();
    // top edge narrower than the bottom: the sides slant out instead of
    // cutting vertical, so the curtain reads as sky, not a pasted flag
    for (let x = cx - w * 0.82; x <= cx + w * 0.82; x += 24) {
      const y = top + Math.sin(x * 0.02 + t * 0.7 + c * 1.7) * 20 + Math.sin(x * 0.043 + t * 0.9 + c) * 7;
      if (x === cx - w * 0.82) g.moveTo(x, y); else g.lineTo(x, y);
    }
    for (let x = cx + w; x >= cx - w; x -= 24) g.lineTo(x, bot + Math.sin(x * 0.016 + t * 0.5 + c * 2.3) * 32 + Math.sin(x * 0.031 + t * 0.8 + c * 1.3) * 9);
    g.closePath();
    g.strokeStyle = `rgba(140,255,200,${base * 0.35})`;
    g.lineWidth = 1.5;
    g.fill();
    g.stroke();
  }
  g.restore();
  if (state.auroraRiding) {
    g.font = 'bold 14px Georgia, serif'; g.textAlign = 'center'; g.fillStyle = '#7fd4c0';
    g.fillText('AURORA RIDING — SPEED ×1.6', 640, 54);
  }
  if (state.systemIndex !== 2) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.translate(640 - state.camera.x, 360 - state.camera.y);
  g.rotate(0.61);
  const band = g.createLinearGradient(0, -HALF_WIDTH, 0, HALF_WIDTH);
  [[0, '127,212,192', 0], [0.5, '150,90,255', 0.30], [1, '127,212,192', 0]].forEach(([o, col, m]) => band.addColorStop(o, `rgba(${col},${m})`));
  g.fillStyle = band;
  g.fillRect(-3200, -HALF_WIDTH, 6400, HALF_WIDTH * 2);
  g.beginPath();
  for (let x = -3200; x <= 3200; x += 32) {
    const y = Math.sin(x * 0.003 + state.playSeconds * 0.5 + 1) * 12;
    if (x === -3200) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.strokeStyle = 'rgba(150,90,255,0.25)';
  g.lineWidth = 2;
  g.stroke();
  g.restore();
}
