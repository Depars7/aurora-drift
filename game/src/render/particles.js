// Particles: thrust exhaust, discovery bursts, collision sparks, scan motes.
// Aurora Drift — render/particles.js
export function createParticles() {
  return [];
}

export function spawnThrust(state, dt) {
  const ship = state.ship;
  if (!ship.thrusting) return;
  const back = ship.angle + Math.PI;
  const n = Math.max(1, Math.round(dt * 90));
  for (let i = 0; i < n; i++) {
    state.particles.push({
      x: ship.x + Math.cos(back) * 16 + (Math.random() - 0.5) * 6,
      y: ship.y + Math.sin(back) * 16 + (Math.random() - 0.5) * 6,
      vx: Math.cos(back) * 60 + (Math.random() - 0.5) * 30,
      vy: Math.sin(back) * 60 + (Math.random() - 0.5) * 30,
      life: 0.5, maxLife: 0.5, size: 3.2,
      color: Math.random() < 0.5 ? '255,190,90' : '255,120,60',
    });
  }
}

export function spawnBurst(state, x, y, color = '255,210,120', count = 42) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 160;
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.9, maxLife: 0.9, size: 2 + Math.random() * 2.5, color,
    });
  }
}

export function spawnSparks(state, x, y, count = 16) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 60 + Math.random() * 140;
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.5, maxLife: 0.5, size: 2, color: '255,150,80',
    });
  }
}

export function tickParticles(state, dt) {
  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.98; p.vy *= 0.98;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.particles.length > 600) state.particles.splice(0, state.particles.length - 600);
}
