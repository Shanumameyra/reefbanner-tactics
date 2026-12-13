// Reefbanner Tactics — game state, turn flow, input, enemy activations,
// abilities, overwatch, win/lose, screenshot staging and test hooks.
// Logic is deterministic: every roll comes from the seeded battle RNG.
import { CLASSES, HEROES, TERRAIN } from './classes.js';
import { MISSIONS, generatedBattle, W, H } from './missions.js';
import { makeRng, hashSeed } from './rng.js';
import { moveRange, tilesInRange, tileAt, unitAt, dist, key } from './pathfinding.js';
import { forecast, canHit, resolveAttack, dealDamage, explodeBarrel, shove, tickTurnStart } from './combat.js';
import { planEnemyTurn, broadsideTarget } from './ai.js';
import { drawBattle, drawMenu, drawEndScreen, drawHelp, VIEW, tileCenter } from './render.js';
import { shotFromQuery } from './shots.js';
import { initAudio, sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
let nextId = 1;

export const state = {
  screen:'menu', frame:0, seed:20261213, unlocked:1, stars:{}, buttons:[],
  units:[], map:[], order:[], activeId:null, round:1, score:0, phase:'player',
  moveTiles:[], rangeTiles:[], abilityTiles:[], pathPreview:null, hoverTile:null,
  hoverUnitId:null, forecast:null, fx:[], log:[], banner:null, hint:null,
  mission:MISSIONS[0], missionIndex:0, mode:'campaign', wave:1, result:null,
  starsEarned:0, endText:'', abilityMode:false, undoSnap:null, timer:0, cursor:{x:1,y:7},
};
try { const save = JSON.parse(localStorage.getItem('reefbanner') || '{}');
  state.unlocked = save.unlocked ?? 1; state.stars = save.stars ?? {}; } catch {}
function persist(){ try{ localStorage.setItem('reefbanner', JSON.stringify({unlocked:state.unlocked, stars:state.stars})); }catch{} }
function log(line){ state.log.push(line); if(state.log.length>30)state.log.shift(); statusEl.textContent=line; }
function applyEvents(events){
  for(const e of events){
    if(e.type==='log') log(e.text);
    else if(e.type==='hit') state.fx.push({x:e.x,y:e.y,t:0,text:e.killed?`-${e.amount} DOWN!`:`-${e.amount}`,color:e.killed?'#ffe066':'#ff9a8a',big:e.killed});
    else if(e.type==='miss'){ state.fx.push({x:e.x,y:e.y,t:0,text:e.text,color:'#cfe2f2',big:true}); sfx.miss(); }
    else if(e.type==='boom'){ state.fx.push({x:e.x,y:e.y,t:0,type:'boom'}); sfx.boom(); }
    else if(e.type==='text') state.fx.push({x:e.x,y:e.y,t:0,text:e.text,color:e.color});
  }
  if(events.some(e=>e.type==='hit')) sfx.hit();
}
const active = () => state.units.find(u=>u.id===state.activeId);
const heroesAlive = () => state.units.filter(u=>u.side==='hero'&&u.hp>0);
const foesAlive = () => state.units.filter(u=>u.side==='foe'&&u.hp>0);

function spawn(cls, side, x, y, hpBonus=0){
  const k = CLASSES[cls];
  while(unitAt(state,x,y) || TERRAIN[state.map[y][x]].blocked){ x=(x+1)%W; if(x===0)y=(y+1)%H; }
  const [cx,cy]=tileCenter(x,y);
  const u={id:nextId++,cls,side,x,y,px:cx,py:cy,hp:k.hp+hpBonus,maxHp:k.hp+hpBonus,ap:2,shield:0,
           cooldown:0,overwatch:false,taunt:false,status:{burn:0,poison:0,stun:0,root:0}};
  state.units.push(u); return u;
}
export function startBattle(mission, seed, mode='campaign', missionIndex=0, wave=1){
  state.mission=mission; state.seed=seed; state.mode=mode; state.missionIndex=missionIndex; state.wave=wave;
  state.rng=makeRng(hashSeed(mission.id+':'+seed+':'+wave));
  state.map=mission.map.slice(); state.units=[]; state.round=1; state.score=wave>1?state.score:0;
  state.log=[]; state.fx=[]; state.result=null; state.screen='battle'; state.hint=mission.intro;
  state.forecast=null; state.abilityMode=false; state.undoSnap=null; state.banner=null;
  mission.heroes.forEach(([x,y],i)=>spawn(HEROES[i],'hero',x,y));
  mission.foes.forEach(([cls,x,y])=>spawn(cls,'foe',x,y, mode==='endless'?(wave-1)*2:0));
  state.order=[...state.units].sort((a,b)=>CLASSES[b.cls].speed-CLASSES[a.cls].speed || (a.side==='hero'?-1:1) || a.id-b.id).map(u=>u.id);
  state.orderIndex=-1;
  log(`${mission.name} — ${mission.objective}. Seed ${seed}.`);
  nextActivation();
}
function refreshOverlays(){
  const u=active(); state.moveTiles=[]; state.rangeTiles=[]; state.abilityTiles=[]; state.pathPreview=null;
  if(!u||u.side!=='hero'||state.phase!=='player'||state.result) return;
  if(state.abilityMode){ state.abilityTiles=abilityTargets(u); return; }
  if(u.ap>=1 && !u.status.root) state.moveTiles=[...moveRange(state,u,CLASSES[u.cls].move).values()].filter(t=>t.cost>0);
  if(u.ap>=1) state.rangeTiles=foesAlive().filter(f=>canHit(state,u,f)).map(f=>({x:f.x,y:f.y}));
}
function abilityTargets(u){
  if(u.cls==='alchemist') return tilesInRange(u,[2,3],false);
  if(u.cls==='archer') return foesAlive().filter(f=>dist(u,f)>=2&&dist(u,f)<=5).map(f=>({x:f.x,y:f.y}));
  if(u.cls==='tide') return heroesAlive().filter(h=>h!==u&&dist(u,h)<=4).map(h=>({x:h.x,y:h.y}));
  if(u.cls==='guardian') return [{x:u.x,y:u.y}];
  return foesAlive().filter(f=>dist(u,f)===1).map(f=>({x:f.x,y:f.y})); // lancer shove, scout backstab
}
function checkEnd(){
  if(state.result) return true;
  const bossDown = state.mission.id==='m6' && !state.units.some(u=>u.cls==='captain'&&u.hp>0);
  if(!foesAlive().length || bossDown){
    state.result='win'; state.screen='end';
    const standing=heroesAlive().length;
    state.starsEarned = 1 + (standing>=5?1:0) + (state.round<=state.mission.par?1:0);
    state.score += 300 + standing*50 + Math.max(0,(state.mission.par-state.round))*40;
    state.endText = state.mode==='endless'
      ? `Wave ${state.wave} cleared! The banner holds and the crew catches its breath (+6 HP).`
      : `The reef is clear and the banner flies over ${state.mission.name.split('· ')[1]||'the island'}. ${standing} of 6 heroes standing.`;
    if(state.mode==='campaign'){ state.stars[state.mission.id]=Math.max(state.stars[state.mission.id]||0,state.starsEarned);
      state.unlocked=Math.max(state.unlocked, Math.min(6,state.missionIndex+2)); persist(); }
    sfx.win(); return true;
  }
  if(!heroesAlive().length){
    state.result='lose'; state.screen='end'; state.starsEarned=0;
    state.endText='Every hero is down. Re-read the forecast, use the groves, and shove them into the sea next time.';
    sfx.lose(); return true;
  }
  return false;
}
function nextActivation(){
  if(checkEnd()) return;
  for(let guard=0; guard<40; guard++){
    state.orderIndex++;
    if(state.orderIndex>=state.order.length){ state.orderIndex=0; state.round++;
      log(`— Round ${state.round} —`); }
    const u=state.units.find(v=>v.id===state.order[state.orderIndex]);
    if(!u||u.hp<=0) continue;
    state.activeId=u.id; state.abilityMode=false; state.forecast=null; state.undoSnap=null;
    const events=[]; tickTurnStart(state,u,events); applyEvents(events);
    if(checkEnd()) return;
    if(u.hp<=0) continue;
    if(u.status.stun>0){ u.status.stun--; log(`${CLASSES[u.cls].name} is Stunned and loses the turn.`); continue; }
    u.ap=2; u.overwatch=false; if(u.cls==='guardian')u.taunt=false;
    state.phase = u.side==='hero' ? 'player' : 'enemy';
    state.banner = u.side==='hero' ? null : '⚔ Raider turn';
    state.timer = u.side==='hero' ? 0 : 34;
    if(u.status.root>0){ log(`${CLASSES[u.cls].name} is rooted — no move this turn.`); }
    refreshOverlays();
    return;
  }
}
function endActivation(){
  const u=active(); if(u&&u.status.root>0)u.status.root--;
  state.banner=null; nextActivation();
}
function overwatchReactions(mover){
  for(const watcher of state.units.filter(u=>u.hp>0&&u.overwatch&&u.side!==mover.side)){
    if(mover.hp<=0) break;
    if(canHit(state,watcher,mover)){
      watcher.overwatch=false;
      log(`◎ ${CLASSES[watcher.cls].name} overwatch fires at ${CLASSES[mover.cls].name}!`);
      const events=[]; resolveAttack(state,watcher,mover,state.rng,events); applyEvents(events);
    }
  }
}
function moveUnit(u, dest){
  state.undoSnap={id:u.id,x:u.x,y:u.y,ap:u.ap};
  u.x=dest.x; u.y=dest.y; u.ap--; sfx.move();
  log(`${CLASSES[u.cls].name} moves to ${dest.x+1},${dest.y+1}.`);
  overwatchReactions(u);
  if(checkEnd())return;
  if(u.hp<=0||u.ap<=0) endActivation(); else refreshOverlays();
}
function attackUnit(u, target){
  u.ap--; state.forecast=null;
  const events=[]; const r=resolveAttack(state,u,target,state.rng,events);
  applyEvents(events); if(r.crit)sfx.crit();
  state.score += r.hit?15:0;
  if(checkEnd())return;
  if(u.hp<=0||u.ap<=0) endActivation(); else refreshOverlays();
}

function useAbility(u, tx, ty){
  const target=unitAt(state,tx,ty), events=[];
  if(u.cooldown>0){ log(`${CLASSES[u.cls].ability} is ready in ${u.cooldown} turn(s).`); return; }
  if(u.cls==='lancer'&&target?.side==='foe'){
    u.ap--; u.cooldown=2; dealDamage(state,target,3,u,events); shove(state,u,target,events);
  } else if(u.cls==='archer'&&target?.side==='foe'){
    u.ap--; u.cooldown=2; const r=resolveAttack(state,u,target,state.rng,events,-3);
    if(r.hit&&target.hp>0){target.status.root=1;log(`⚓ ${CLASSES[target.cls].name} is rooted.`);}
  } else if(u.cls==='tide'&&target?.side==='hero'){
    u.ap--; u.cooldown=2; target.hp=Math.min(target.maxHp,target.hp+9); sfx.heal();
    state.fx.push({x:target.x,y:target.y,t:0,text:'+9 HP',color:'#7de08a',big:true});
    for(let i=0;i<2;i++){const dx=Math.sign(u.x-target.x),dy=Math.sign(u.y-target.y);
      const nx=target.x+dx,ny=target.y+dy;
      if((dx||dy)&&nx>=0&&ny>=0&&nx<W&&ny<H&&!unitAt(state,nx,ny)&&!TERRAIN[tileAt(state,nx,ny)].blocked){target.x=nx;target.y=ny;}else break;}
    log(`Tidecaller mends and pulls ${CLASSES[target.cls].name} to safety.`);
  } else if(u.cls==='alchemist'){
    u.ap--; u.cooldown=2; events.push({type:'boom',x:tx,y:ty});
    log('Ember Flask bursts in a 3x3!');
    for(const v of state.units.filter(v=>v.hp>0&&Math.abs(v.x-tx)<=1&&Math.abs(v.y-ty)<=1)){
      dealDamage(state,v,5,u,events); if(v.hp>0)v.status.burn=2; }
    if(tileAt(state,tx,ty)==='o') explodeBarrel(state,tx,ty,events);
  } else if(u.cls==='scout'&&target?.side==='foe'){
    u.ap--; u.cooldown=2; const r=resolveAttack(state,u,target,state.rng,events,0);
    if(r.hit)log('Backstab! Flanked foes take +6 from the Scout.');
  } else if(u.cls==='guardian'){
    u.ap--; u.cooldown=3; u.taunt=true;
    for(const v of heroesAlive().filter(h=>dist(h,u)<=1)){v.shield=Math.max(v.shield,8);
      state.fx.push({x:v.x,y:v.y,t:0,text:'AEGIS +8',color:'#9adbe8'});}
    log('Stone Guardian raises the Aegis Wall and taunts nearby raiders.');
  } else { log('That is not a valid ability target.'); return; }
  applyEvents(events); state.abilityMode=false; state.score+=20;
  if(checkEnd())return;
  if(u.hp<=0||u.ap<=0) endActivation(); else refreshOverlays();
}
function enemyActivation(){
  const u=active(); if(!u||u.hp<=0){endActivation();return;}
  state.banner=null;
  // Captain broadside every other round instead of a normal attack.
  if(u.cls==='captain' && state.round%2===0){
    const t=broadsideTarget(state), events=[{type:'boom',x:t.x,y:t.y}];
    log(`☠ Captain Vesskar broadsides the 3x3 around ${t.x+1},${t.y+1}!`);
    for(const v of heroesAlive().filter(h=>Math.abs(h.x-t.x)<=1&&Math.abs(h.y-t.y)<=1)) dealDamage(state,v,6,u,events);
    applyEvents(events); if(!checkEnd()) endActivation(); return;
  }
  const plan=planEnemyTurn(state,u);
  if(plan.path?.length>1){
    const dest=plan.path[plan.path.length-1];
    if(u.cls==='wraith'){ state.fx.push({x:u.x,y:u.y,t:0,text:'mist…',color:'#9adbe8'}); }
    u.x=dest[0]; u.y=dest[1];
    log(`${CLASSES[u.cls].name} advances.`);
    overwatchReactions(u);
    if(checkEnd())return;
    if(u.hp<=0){endActivation();return;}
  }
  const target=plan.target && plan.target.hp>0 && canHit(state,u,plan.target) ? plan.target
    : heroesAlive().find(h=>canHit(state,u,h));
  if(target){
    // Sapper prefers blowing a barrel next to heroes.
    const events=[]; const r=resolveAttack(state,u,target,state.rng,events);
    applyEvents(events); if(r.crit)sfx.crit();
  } else if(u.cls==='hexer'){
    const wounded=state.units.filter(v=>v.side==='foe'&&v.hp>0&&v.hp<v.maxHp-4).sort((a,b)=>a.hp-b.hp)[0];
    if(wounded){wounded.hp=Math.min(wounded.maxHp,wounded.hp+6);
      state.fx.push({x:wounded.x,y:wounded.y,t:0,text:'+6 HP',color:'#7de08a'});
      log(`Brine Hexer patches up ${CLASSES[wounded.cls].name}.`);}
  }
  if(!checkEnd()) endActivation();
}
function playerAction(id){
  const u=active();
  if(id==='menu'){state.screen='menu';state.result=null;return;}
  if(id==='mute'){log(toggleMute()?'Muted.':'Sound on.');return;}
  if(id==='help'){state.prevScreen=state.screen;state.screen='help';return;}
  if(state.screen!=='battle'||state.phase!=='player'||!u) return;
  if(id==='ability'){ if(u.cooldown>0){log(`${CLASSES[u.cls].ability} ready in ${u.cooldown}.`);return;}
    state.abilityMode=!state.abilityMode; sfx.select(); refreshOverlays(); }
  else if(id==='overwatch'&&u.ap>=1){u.overwatch=true;u.ap=0;log(`◎ ${CLASSES[u.cls].name} on overwatch.`);endActivation();}
  else if(id==='wait'){log(`${CLASSES[u.cls].name} waits.`);endActivation();}
  else if(id==='end'){endActivation();}
  else if(id==='undo'&&state.undoSnap&&state.undoSnap.id===u.id){
    u.x=state.undoSnap.x;u.y=state.undoSnap.y;u.ap=state.undoSnap.ap;state.undoSnap=null;
    log('Move undone.');refreshOverlays();}
}
function clickTile(x,y){
  const u=active(); if(state.screen!=='battle'||state.phase!=='player'||!u||state.result)return;
  state.cursor={x,y};
  const clicked=unitAt(state,x,y);
  if(state.abilityMode){ if(state.abilityTiles.some(t=>t.x===x&&t.y===y)) useAbility(u,x,y); return; }
  if(clicked?.side==='foe'&&u.ap>=1&&canHit(state,u,clicked)){attackUnit(u,clicked);return;}
  const dest=state.moveTiles.find(t=>t.x===x&&t.y===y);
  if(dest&&u.ap>=1){moveUnit(u,dest);return;}
  if(clicked)log(`${CLASSES[clicked.cls].name}: HP ${clicked.hp}/${clicked.maxHp}, move ${CLASSES[clicked.cls].move}, range ${CLASSES[clicked.cls].range.join('-')}.`);
}
function hoverTile(x,y){
  state.hoverTile={x,y}; state.cursor={x,y};
  const u=active(), target=unitAt(state,x,y);
  state.hoverUnitId=target?.id??null;
  state.forecast=null; state.pathPreview=null;
  if(state.screen!=='battle'||state.phase!=='player'||!u)return;
  const dest=state.moveTiles.find(t=>t.x===x&&t.y===y);
  if(dest)state.pathPreview=dest.path;
  if(target?.side==='foe'&&canHit(state,u,target))
    state.forecast={f:forecast(state,u,target),attacker:u,target};
}
function menuAction(id){
  initAudio();
  if(id.startsWith('mission:')){const i=Number(id.split(':')[1]);
    if(state.unlocked>i)startBattle(MISSIONS[i],MISSIONS[i].seed,'campaign',i); else log('Locked.');}
  else if(id==='skirmish')startBattle(generatedBattle(makeRng(state.seed),1),state.seed,'skirmish');
  else if(id==='daily')startBattle(generatedBattle(makeRng(20261213),2),20261213,'daily');
  else if(id==='endless')startBattle(generatedBattle(makeRng(state.seed+1),1,true),state.seed,'endless',0,1);
  else if(id==='help'){state.prevScreen='menu';state.screen='help';}
  else if(id==='closeHelp')state.screen=state.prevScreen||'menu';
  else if(id==='menu'){state.screen='menu';state.result=null;}
  else if(id==='again'||id==='next'){
    if(state.mode==='endless'&&id==='next'&&state.result==='win'){
      const hp=heroesAlive().map(h=>[h.cls,Math.min(h.maxHp,h.hp+6)]);
      startBattle(generatedBattle(makeRng(state.seed+state.wave+1),state.wave+1,true),state.seed,'endless',0,state.wave+1);
      for(const [cls,v] of hp){const h=state.units.find(u=>u.cls===cls);if(h)h.hp=v;}
    } else if(state.mode==='campaign'&&id==='next'&&state.result==='win'&&state.missionIndex<5){
      const i=state.missionIndex+1;startBattle(MISSIONS[i],MISSIONS[i].seed,'campaign',i);
    } else startBattle(state.mission,state.seed,state.mode,state.missionIndex,state.wave);
  }
}
function toLogical(e){const r=canvas.getBoundingClientRect();
  return [(e.clientX-r.left)*VIEW.w/r.width,(e.clientY-r.top)*VIEW.h/r.height];}
canvas.addEventListener('pointermove',e=>{const[mx,my]=toLogical(e);
  const x=Math.floor((mx-VIEW.bx)/VIEW.tile),y=Math.floor((my-VIEW.by)/VIEW.tile);
  if(x>=0&&y>=0&&x<W&&y<H)hoverTile(x,y); else {state.hoverTile=null;state.forecast=null;}});
canvas.addEventListener('pointerdown',e=>{initAudio();const[mx,my]=toLogical(e);
  if(e.button===2){state.abilityMode=false;state.forecast=null;refreshOverlays();return;}
  const btn=(state.buttons||[]).find(b=>mx>=b.x&&mx<=b.x+b.w&&my>=b.y&&my<=b.y+b.h);
  if(btn){ if(state.screen==='battle')playerAction(btn.id); else menuAction(btn.id); return; }
  const x=Math.floor((mx-VIEW.bx)/VIEW.tile),y=Math.floor((my-VIEW.by)/VIEW.tile);
  if(x>=0&&y>=0&&x<W&&y<H)clickTile(x,y);});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
window.addEventListener('keydown',e=>{
  initAudio(); const k=e.key.toLowerCase();
  if(k==='m'){log(toggleMute()?'Muted.':'Sound on.');return;}
  if(k==='h'||k==='escape'){ if(state.screen==='help')state.screen=state.prevScreen||'menu';
    else {state.prevScreen=state.screen;state.screen='help';} return; }
  if(state.screen==='menu'){ if(k==='r'){state.seed+=1;} if(k==='enter')menuAction('mission:0'); return; }
  if(state.screen==='end'){ if(k==='enter')menuAction('next'); return; }
  if(state.screen!=='battle')return;
  const c=state.cursor;
  if(k==='arrowleft'||k==='a')c.x=Math.max(0,c.x-1);
  else if(k==='arrowright'||k==='d')c.x=Math.min(W-1,c.x+1);
  else if(k==='arrowup')c.y=Math.max(0,c.y-1);
  else if(k==='arrowdown'||k==='s')c.y=Math.min(H-1,c.y+1);
  else if(k==='enter'||k===' ')clickTile(c.x,c.y);
  else if(k==='q')playerAction('ability');
  else if(k==='w')playerAction('overwatch');
  else if(k==='e')playerAction('end');
  else if(k==='u')playerAction('undo');
  else return;
  hoverTile(c.x,c.y); e.preventDefault();
});
function stepFrame(){
  state.frame++;
  for(const u of state.units){const[cx,cy]=tileCenter(u.x,u.y);
    u.px+=(cx-u.px)*0.22;u.py+=(cy-u.py)*0.22;}
  state.fx=state.fx.filter(f=>++f.t<46);
  if(state.screen==='battle'&&state.phase==='enemy'&&!state.result){
    if(--state.timer<=0)enemyActivation();
  }
}
function draw(){
  const scale=Math.min(innerWidth/VIEW.w,innerHeight/VIEW.h);
  canvas.width=Math.round(VIEW.w*scale*devicePixelRatio);canvas.height=Math.round(VIEW.h*scale*devicePixelRatio);
  ctx.setTransform(canvas.width/VIEW.w,0,0,canvas.height/VIEW.h,0,0);
  if(state.screen==='menu')drawMenu(ctx,state);
  else if(state.screen==='help')drawHelp(ctx,state);
  else if(state.screen==='end')drawEndScreen(ctx,state);
  else drawBattle(ctx,state);
}
let last=0;
function loop(ts){ if(ts-last>15){stepFrame();last=ts;} draw(); requestAnimationFrame(loop); }
// Deterministic test hooks (develop-web-game pattern).
window.advanceTime=(ms)=>{const n=Math.round(ms/16.667);for(let i=0;i<n;i++)stepFrame();draw();};
window.render_game_to_text=()=>JSON.stringify({screen:state.screen,mission:state.mission.name,
  round:state.round,score:state.score,phase:state.phase,result:state.result,
  active:active()?CLASSES[active().cls].name:null,
  units:state.units.filter(u=>u.hp>0).map(u=>({cls:u.cls,side:u.side,x:u.x,y:u.y,hp:u.hp,ap:u.ap})),
  log:state.log.slice(-3)});
// Screenshot staging: real battle states posed through the same code paths.
function stageShot(shot){
  state.unlocked=6; state.stars={m1:3,m2:3,m3:2,m4:2,m5:2};
  if(shot.stage==='menu'){state.screen='menu';draw();return;}
  startBattle(MISSIONS[shot.mission],shot.seed,'campaign',shot.mission);
  const put=(cls,x,y,hp)=>{const u=state.units.find(v=>v.cls===cls);u.x=x;u.y=y;if(hp)u.hp=hp;
    const[cx,cy]=tileCenter(x,y);u.px=cx;u.py=cy;return u;};
  if(shot.stage==='midbattle'||shot.stage==='broadside'){
    put('lancer',6,4);put('archer',3,3);put('tide',4,6);put('alchemist',4,2);
    put('scout',7,6);put('guardian',7,5);put('captain',9,4,44);put('brute',7,4,7);
    put('hexer',10,1);put('slinger',11,6);put('wraith',8,7);put('sapper',10,8);put('raider',7,3,14);
    state.round=4;state.score=640;
    const lancer=state.units.find(u=>u.cls==='lancer');
    state.activeId=lancer.id;state.phase='player';lancer.ap=2;
    state.units.find(u=>u.cls==='guardian').shield=8;
    state.units.find(u=>u.cls==='raider').status.burn=1;
    state.units.find(u=>u.cls==='archer').overwatch=true;
    log('Banner Lancer flanked the Hull Brute — forecast shows the kill.');
    log('Ember Alchemist burned the Raider. Captain Vesskar winds up a Broadside…');
    if(shot.stage==='midbattle'){
      refreshOverlays(); hoverTile(7,4);
      state.hint='Blue = move · red ⌖ = attack range · hover any foe for the exact forecast. Flanked foes: +15% hit!';
    } else {
      const alc=state.units.find(u=>u.cls==='alchemist');
      state.activeId=alc.id;alc.ap=2;state.abilityMode=true;refreshOverlays();
      state.abilityTiles=[];for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)state.abilityTiles.push({x:9+dx,y:4+dy});
      state.banner='☠ BROADSIDE NEXT ROUND!';
      state.hint='Ember Flask: 3x3 splash + Burn. The purple area catches Vesskar and his crew — combos win islands.';
      hoverTile(9,4);
    }
  }
  if(shot.stage==='victory'){
    state.round=6;state.score=1240;state.result='win';state.screen='end';state.starsEarned=3;
    state.endText='The causeway held. Raiders shoved into the shallows, the shrine kept the line alive, and the banner still flies.';
    log('Victory on the causeway!');
  }
  draw();
}
const shot=shotFromQuery(location.search);
if(shot)stageShot(shot); else draw();
requestAnimationFrame(loop);
