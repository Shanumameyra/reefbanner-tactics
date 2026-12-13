// Combat maths: hit forecast with every modifier named, damage, status
// effects, barrels, shoves and counterattacks. The forecast the player sees
// is computed here, so the preview can never lie about the resolution.
import { CLASSES, TERRAIN } from './classes.js';
import { tileAt, unitAt, dist, inBoard } from './pathfinding.js';

export function flankedBy(state, target, attackerSide) {
  return state.units.filter(u => u.hp>0 && u.side===attackerSide && dist(u,target)===1).length >= 2;
}
export function forecast(state, attacker, target, bonusDmg = 0) {
  const a = CLASSES[attacker.cls];
  const reasons = [];
  let hit = a.hit;
  const cover = TERRAIN[tileAt(state, target.x, target.y)].cover;
  if (cover) { hit -= cover; reasons.push(`palm cover -${cover}%`); }
  if (TERRAIN[tileAt(state, attacker.x, attacker.y)].high) { hit += 10; reasons.push('high dune +10%'); }
  if (flankedBy(state, target, attacker.side)) { hit += 15; reasons.push('flanked +15%'); }
  if (target.status.root) { hit += 10; reasons.push('rooted +10%'); }
  hit = Math.max(30, Math.min(98, hit));
  let dmg = a.dmg + bonusDmg;
  if (attacker.cls==='scout' && flankedBy(state, target, attacker.side)) dmg += 6;
  const counter = target.hp > 0 && canHit(state, target, attacker)
    ? Math.round(CLASSES[target.cls].dmg * 0.6) : 0;
  return { hit, dmgMin: Math.max(1, dmg-1), dmgMax: dmg+1, dmg, reasons, counter,
           kills: dmg-1 >= target.hp + (target.shield||0) };
}
export function canHit(state, attacker, target) {
  const [lo, hi] = CLASSES[attacker.cls].range;
  const max = hi + (TERRAIN[tileAt(state, attacker.x, attacker.y)].high && hi > 1 ? 1 : 0);
  const d = dist(attacker, target);
  return d >= lo && d <= max;
}
// Apply damage through shield; returns log lines + fx events for the renderer.
export function dealDamage(state, target, amount, source, events) {
  let left = amount;
  if (target.shield > 0) { const absorbed = Math.min(target.shield, left); target.shield -= absorbed; left -= absorbed;
    if (absorbed) events.push({type:'text', x:target.x, y:target.y, text:`shield -${absorbed}`, color:'#9adbe8'}); }
  target.hp -= left;
  events.push({type:'hit', x:target.x, y:target.y, amount:left, killed:target.hp<=0});
  if (target.hp <= 0) {
    target.hp = 0;
    state.score += target.side === 'foe' ? 100 + CLASSES[target.cls].hp : 0;
    events.push({type:'log', text:`${CLASSES[target.cls].name} is down!`});
  }
  return left;
}
export function explodeBarrel(state, x, y, events) {
  state.map[y] = state.map[y].substring(0,x) + '.' + state.map[y].substring(x+1);
  events.push({type:'boom', x, y});
  events.push({type:'log', text:'Powder barrel explodes! 8 damage in 3x3.'});
  for (const u of state.units.filter(u=>u.hp>0 && Math.abs(u.x-x)<=1 && Math.abs(u.y-y)<=1))
    dealDamage(state, u, 8, 'barrel', events);
}
// Resolve one attack roll. rng is the battle stream: deterministic per seed.
export function resolveAttack(state, attacker, target, rng, events, bonusDmg = 0) {
  const f = forecast(state, attacker, target, bonusDmg);
  const roll = rng.range(1, 100);
  if (roll > f.hit) {
    events.push({type:'miss', x:target.x, y:target.y, text:`MISS ${roll}>${f.hit}%`});
    events.push({type:'log', text:`${CLASSES[attacker.cls].name} misses ${CLASSES[target.cls].name} (${roll} vs ${f.hit}%${f.reasons.length?': '+f.reasons.join(', '):''}).`});
    return { hit:false, forecast:f };
  }
  const dmg = rng.range(f.dmgMin, f.dmgMax);
  const crit = roll <= 10;
  dealDamage(state, target, crit ? dmg + 3 : dmg, attacker, events);
  events.push({type:'log', text:`${CLASSES[attacker.cls].name} hits ${CLASSES[target.cls].name} for ${crit?dmg+3:dmg}${crit?' CRIT':''}.`});
  if (attacker.cls==='hexer' && target.hp>0) { target.status.poison = 2; events.push({type:'log', text:`${CLASSES[target.cls].name} is poisoned (3/turn).`}); }
  if (TERRAIN[tileAt(state,target.x,target.y)].barrel) explodeBarrel(state, target.x, target.y, events);
  // Counterattack if the defender survives and can reach the attacker.
  if (target.hp > 0 && f.counter > 0 && rng.chance(75)) {
    events.push({type:'log', text:`${CLASSES[target.cls].name} counterattacks for ${f.counter}.`});
    dealDamage(state, attacker, f.counter, target, events);
  }
  return { hit:true, dmg, crit, forecast:f };
}
// Shove: push target away from attacker; rock/water/edge slam for +4 + Stun.
export function shove(state, attacker, target, events) {
  const dx = Math.sign(target.x - attacker.x), dy = Math.sign(target.y - attacker.y);
  let moved = 0;
  for (let i=0;i<2;i++) {
    const nx = target.x + dx, ny = target.y + dy;
    if (!inBoard(nx,ny) || TERRAIN[tileAt(state,nx,ny)].blocked || unitAt(state,nx,ny)) {
      dealDamage(state, target, 4, attacker, events);
      target.status.stun = 1;
      events.push({type:'log', text:`${CLASSES[target.cls].name} slams into ${inBoard(nx,ny)?TERRAIN[tileAt(state,nx,ny)].name:'the reef edge'}: +4 and Stunned!`});
      return moved;
    }
    target.x = nx; target.y = ny; moved++;
    if (tileAt(state,nx,ny) === '~') {
      target.status.stun = 1;
      events.push({type:'log', text:`${CLASSES[target.cls].name} is shoved into the shallows: Stunned!`});
      return moved;
    }
  }
  events.push({type:'log', text:`${CLASSES[target.cls].name} is shoved back ${moved} tiles.`});
  return moved;
}
// Start-of-turn ticks: burn, poison, shrine healing, cooldowns.
export function tickTurnStart(state, unit, events) {
  if (unit.status.burn > 0) { unit.status.burn--; dealDamage(state, unit, 3, 'burn', events);
    events.push({type:'log', text:`${CLASSES[unit.cls].name} burns for 3.`}); }
  if (unit.hp>0 && unit.status.poison > 0) { unit.status.poison--; dealDamage(state, unit, 3, 'poison', events);
    events.push({type:'log', text:`${CLASSES[unit.cls].name} takes 3 poison.`}); }
  if (unit.hp>0 && TERRAIN[tileAt(state,unit.x,unit.y)].shrine && unit.hp < unit.maxHp) {
    unit.hp = Math.min(unit.maxHp, unit.hp + 4);
    events.push({type:'text', x:unit.x, y:unit.y, text:'shrine +4', color:'#7de08a'});
  }
  if (unit.cooldown > 0) unit.cooldown--;
}
