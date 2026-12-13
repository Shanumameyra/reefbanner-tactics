// Screenshot staging: ?shot=cover|menu|boss|victory&seed=N loads a real,
// playable battle state (same code paths as play) posed for the camera.
export const SHOTS = {
  cover:   { mission: 5, stage: 'midbattle' },  // Vesskar map, lancer selected, forecast open
  menu:    { mission: 0, stage: 'menu' },
  boss:    { mission: 5, stage: 'broadside' },  // alchemist flask area + captain
  victory: { mission: 2, stage: 'victory' },
};
export function shotFromQuery(search) {
  const q = new URLSearchParams(search);
  const name = q.get('shot');
  return name && SHOTS[name] ? { name, ...SHOTS[name], seed: Number(q.get('seed') || 606) } : null;
}
