// Enemy AI: utility scoring over every reachable destination + target pair.
// It values kills, expected damage, cover, high ground, shrines, barrel
// splash, healing wounded allies (hexer), and not ending its move in the
// open next to three heroes. Deterministic: ties break by tile order.
import { CLASSES, TERRAIN } from './classes.js';
import { moveRange, tileAt, dist } from './pathfinding.js';
import { forecast, canHit } from './combat.js';

function positionScore(state, unit, x, y) {
  const t = TERRAIN[tileAt(state, x, y)];
  let s = t.cover * 0.25 + (t.high ? 6 : 0) + (t.shrine ? 5 : 0);
  const heroesNear = state.units.filter(u => u.hp>0 && u.side==='hero' && Math.abs(u.x-x)+Math.abs(u.y-y) <= 2).length;
  s -= heroesNear * 4;
  if (t.barrel) s -= 18; // do not stand on the powder
  return s;
}
// Choose the best (destination, target) plan for one enemy activation.
export function planEnemyTurn(state, unit) {
  const heroes = state.units.filter(u => u.hp>0 && u.side==='hero');
  if (!heroes.length) return { path:[[unit.x,unit.y]], target:null };
  const reach = moveRange(state, unit, unit.status.root ? 0 : CLASSES[unit.cls].move);
  // Taunt: a shielding Guardian pulls adjacent foes onto itself.
  const taunter = heroes.find(h => h.cls==='guardian' && h.taunt && dist(h,unit) <= 3);
  const targets = taunter ? [taunter] : heroes;
  let best = null;
  for (const dest of reach.values()) {
    const ghost = { ...unit, x:dest.x, y:dest.y };
    let score = positionScore(state, unit, dest.x, dest.y) - dest.cost * 0.4;
    let target = null;
    for (const hero of targets) {
      if (!canHit(state, ghost, hero)) continue;
      const f = forecast(state, ghost, hero);
      let value = f.dmg * (f.hit/100) * 3;
      if (f.kills) value += 60;
      if (hero.hp <= 8) value += 14;               // finish the wounded
      if (hero.cls==='tide') value += 8;           // hunt the healer
      if (hero.cls==='guardian') value -= 5;       // avoid the wall
      if (unit.cls==='hexer' && !hero.status.poison) value += 7;
      if (unit.cls==='captain') value += splashValue(state, hero) ;
      if (value > (target?.value ?? -Infinity)) target = { unit:hero, value };
    }
    if (target) score += target.value;
    else {
      // No shot from here: close on the nearest hero, preferring cover.
      const nearest = Math.min(...targets.map(h => Math.abs(h.x-dest.x)+Math.abs(h.y-dest.y)));
      score -= nearest * 3.2;
    }
    if (!best || score > best.score) best = { score, path:dest.path, dest, target: target?.unit ?? null };
  }
  return best;
}
function splashValue(state, center) {
  return state.units.filter(u=>u.hp>0 && u.side==='hero' && Math.abs(u.x-center.x)<=1 && Math.abs(u.y-center.y)<=1).length * 9;
}
// Boss broadside target: the 3x3 holding the most heroes.
export function broadsideTarget(state) {
  let best = null;
  for (const h of state.units.filter(u=>u.hp>0 && u.side==='hero')) {
    const n = splashValue(state, h) / 9;
    if (!best || n > best.n) best = { x:h.x, y:h.y, n };
  }
  return best;
}
