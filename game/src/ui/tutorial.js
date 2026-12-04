// Tutorial: four short steps shown at the start of a new game, dismissible.
// Aurora Drift — ui/tutorial.js
export const TUTORIAL_STEPS = [
  { title: 'Fly', text: 'W / ↑ thrust · A D steer · S / Space brake. Drift is real — plan your burns.' },
  { title: 'Scan', text: 'Hold X near a shimmer to send a pulse. Fill the ring to reveal what is there.' },
  { title: 'Survive', text: 'Watch fuel and hull. The gold ring on the map is how far your fuel reaches.' },
  { title: 'Explore', text: 'Discoveries open lanes and gear. Complete the Atlas (12), then come home.' },
];

export function createTutorial() {
  return { step: 0, done: false };
}

/** Advance one step; returns true when the tutorial just finished. */
export function advanceTutorial(state) {
  const tut = state.tutorial;
  tut.step++;
  if (tut.step >= TUTORIAL_STEPS.length) { tut.done = true; return true; }
  return false;
}
