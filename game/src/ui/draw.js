// Shared canvas UI helpers: parchment panels, buttons, bars.
// Aurora Drift — ui/draw.js
// Palette: deep teal space + warm parchment + amber gold (not neon-on-black).
export const UI = {
  parchment: '#f2e6c9',
  parchmentDim: '#d9c9a3',
  ink: '#2a2118',
  inkSoft: '#5a4a33',
  panel: 'rgba(16, 28, 36, 0.82)',
  panelEdge: '#c9a86a',
  gold: '#e8b64c',
  goldDim: '#a8853c',
  teal: '#7fd4c0',
  red: '#e86a5a',
  green: '#8ac07a',
  blue: '#8ab8e8',
};

/** Rounded-rect path. */
export function rrect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** Parchment panel (light, warm) — used for cards and menus. */
export function parchmentPanel(g, x, y, w, h, alpha = 0.96) {
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = UI.parchment;
  rrect(g, x, y, w, h, 10);
  g.fill();
  g.globalAlpha = 1;
  g.strokeStyle = UI.goldDim;
  g.lineWidth = 2;
  rrect(g, x + 1, y + 1, w - 2, h - 2, 9);
  g.stroke();
  g.strokeStyle = 'rgba(90,74,51,0.35)';
  g.lineWidth = 1;
  rrect(g, x + 6, y + 6, w - 12, h - 12, 7);
  g.stroke();
  g.restore();
}

/** Dark glass panel — used for the HUD. */
export function glassPanel(g, x, y, w, h) {
  g.save();
  g.fillStyle = UI.panel;
  rrect(g, x, y, w, h, 8);
  g.fill();
  g.strokeStyle = 'rgba(201,168,106,0.6)';
  g.lineWidth = 1;
  rrect(g, x + 0.5, y + 0.5, w - 1, h - 1, 8);
  g.stroke();
  g.restore();
}

/**
 * Draw a button and register it for clicks. `state.uiButtons` is rebuilt each frame.
 * Returns true when the mouse is hovering it.
 */
export function button(g, state, x, y, w, h, label, opts = {}) {
  const hover = state.input.mouse.x >= x && state.input.mouse.x <= x + w &&
    state.input.mouse.y >= y && state.input.mouse.y <= y + h;
  const disabled = !!opts.disabled;
  g.save();
  g.fillStyle = disabled ? 'rgba(58,48,34,0.92)' : hover ? '#f6e7bd' : UI.parchment;
  rrect(g, x, y, w, h, 7);
  g.fill();
  g.strokeStyle = disabled ? '#8a7a55' : UI.goldDim;
  g.lineWidth = 1.5;
  rrect(g, x + 0.5, y + 0.5, w - 1, h - 1, 7);
  g.stroke();
  g.fillStyle = disabled ? UI.parchment : UI.ink;
  g.font = `bold ${opts.fontSize || 15}px Georgia, serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, x + w / 2, y + h / 2 + 1);
  g.restore();
  if (!disabled) state.uiButtons.push({ x, y, w, h, action: opts.action, data: opts.data });
  return hover && !disabled;
}

/** Horizontal bar (fuel / hull / progress). */
export function bar(g, x, y, w, h, frac, fill, bg = 'rgba(0,0,0,0.45)') {
  const f = Math.max(0, Math.min(1, frac));
  g.save();
  g.fillStyle = bg;
  rrect(g, x, y, w, h, h / 2);
  g.fill();
  if (f > 0) {
    g.fillStyle = fill;
    rrect(g, x, y, Math.max(h, w * f), h, h / 2);
    g.fill();
  }
  g.strokeStyle = 'rgba(242,230,201,0.5)';
  g.lineWidth = 1;
  rrect(g, x + 0.5, y + 0.5, w - 1, h - 1, h / 2);
  g.stroke();
  g.restore();
}
