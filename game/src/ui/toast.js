// Toasts: small transient messages (fuel low, lane opened, saved…).
// Aurora Drift — ui/toast.js
export function createToasts() {
  return [];
}

/** Push a toast that lives `seconds`. */
export function pushToast(state, text, seconds = 3.5) {
  state.toasts.push({ text, t: seconds });
  if (state.toasts.length > 4) state.toasts.shift();
}

export function tickToasts(state, dt) {
  for (const t of state.toasts) t.t -= dt;
  state.toasts = state.toasts.filter((t) => t.t > 0);
}
