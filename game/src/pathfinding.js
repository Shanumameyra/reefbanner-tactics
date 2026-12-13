// A* pathfinding and Dijkstra move-range over terrain costs.
// Units block their tile; the Scout's dash may pass through foes.
import { TERRAIN } from './classes.js';
import { W, H } from './missions.js';
export const key = (x, y) => x + ',' + y;
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const DIRS = [[1,0],[-1,0],[0,1],[0,-1]];

export function tileAt(state, x, y) { return state.map[y][x]; }
export function unitAt(state, x, y) { return state.units.find(u => u.hp > 0 && u.x === x && u.y === y); }
function stepCost(state, unit, x, y, passThrough) {
  if (!inBoard(x, y)) return Infinity;
  const t = TERRAIN[tileAt(state, x, y)];
  if (t.blocked) return Infinity;
  const occ = unitAt(state, x, y);
  if (occ && occ !== unit && !(passThrough && occ.side !== unit.side)) return Infinity;
  return t.cost;
}
// Every tile the unit can end a move on, with its cheapest cost and path.
export function moveRange(state, unit, budget) {
  const pass = unit.cls === 'scout';
  const best = new Map([[key(unit.x, unit.y), { x:unit.x, y:unit.y, cost:0, path:[[unit.x, unit.y]] }]]);
  const open = [{ x:unit.x, y:unit.y, cost:0 }];
  while (open.length) {
    open.sort((a, b) => a.cost - b.cost);
    const cur = open.shift();
    const curNode = best.get(key(cur.x, cur.y));
    if (cur.cost > curNode.cost) continue;
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      const c = stepCost(state, unit, nx, ny, pass);
      if (!isFinite(c)) continue;
      const total = cur.cost + c;
      if (total > budget) continue;
      const old = best.get(key(nx, ny));
      if (!old || total < old.cost) {
        best.set(key(nx, ny), { x:nx, y:ny, cost:total, path:[...curNode.path, [nx, ny]] });
        open.push({ x:nx, y:ny, cost:total });
      }
    }
  }
  for (const [k, v] of best) if (unitAt(state, v.x, v.y) && !(v.x===unit.x&&v.y===unit.y)) best.delete(k);
  return best;
}
// A* single path, used by the enemy AI to close on a target tile.
export function findPath(state, unit, tx, ty, budget = 99) {
  const pass = unit.cls === 'scout' || unit.cls === 'wraith';
  const open = [{ x:unit.x, y:unit.y, g:0, f:Math.abs(tx-unit.x)+Math.abs(ty-unit.y), path:[[unit.x,unit.y]] }];
  const seen = new Map([[key(unit.x,unit.y), 0]]);
  while (open.length) {
    open.sort((a,b)=>a.f-b.f);
    const cur = open.shift();
    if (cur.x === tx && cur.y === ty) return cur;
    for (const [dx,dy] of DIRS) {
      const nx=cur.x+dx, ny=cur.y+dy;
      const c = stepCost(state, unit, nx, ny, pass);
      if (!isFinite(c)) continue;
      const g = cur.g + c;
      if (g > budget || (seen.get(key(nx,ny)) ?? Infinity) <= g) continue;
      seen.set(key(nx,ny), g);
      open.push({ x:nx, y:ny, g, f:g+Math.abs(tx-nx)+Math.abs(ty-ny), path:[...cur.path,[nx,ny]] });
    }
  }
  return null;
}
export function tilesInRange(unit, range, highGround) {
  const max = range[1] + (highGround && range[1] > 1 ? 1 : 0);
  const out = [];
  for (let y=0;y<H;y++) for (let x=0;x<W;x++) {
    const d = Math.abs(x-unit.x)+Math.abs(y-unit.y);
    if (d >= range[0] && d <= max) out.push({x,y});
  }
  return out;
}
