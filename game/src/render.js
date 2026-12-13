// Canvas renderer: island board, class silhouettes, move/range overlays,
// initiative turn-order bar, forecast panel, menu and debrief screens.
import { CLASSES, TERRAIN, HEROES } from './classes.js';
import { W, H, MISSIONS } from './missions.js';
export const VIEW = { w:1280, h:720, bx:18, by:66, tile:64 };
export const tileCenter = (x,y) => [VIEW.bx + x*VIEW.tile + 32, VIEW.by + y*VIEW.tile + 32];

function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
function panel(c,x,y,w,h,fill='rgba(13,28,44,.92)'){rr(c,x,y,w,h,12);c.fillStyle=fill;c.fill();c.strokeStyle='rgba(140,190,230,.35)';c.lineWidth=1.5;c.stroke();}
function text(c,s,x,y,size=16,color='#eaf3fb',align='left',bold=false){c.fillStyle=color;c.font=`${bold?'700 ':''}${size}px system-ui,Segoe UI,Roboto,sans-serif`;c.textAlign=align;c.textBaseline='middle';c.fillText(s,x,y);}
function wrap(c,s,x,y,maxW,size=15,color='#cfe2f2',lh=20){const words=String(s).split(' ');let line='',yy=y;for(const w of words){if(c.measureText(line+' '+w).width>maxW&&line){text(c,line,x,yy,size,color);line=w;yy+=lh;}else line=line?line+' '+w:w;}if(line)text(c,line,x,yy,size,color);return yy+lh;}

export function drawTerrainTile(c, ch, x, y, frame) {
  const px = VIEW.bx + x*VIEW.tile, py = VIEW.by + y*VIEW.tile, T = VIEW.tile;
  const sand = (x+y)%2 ? '#e6cf9a' : '#ecd9a8';
  c.fillStyle = ch==='~' ? '#2e7fb8' : sand; c.fillRect(px,py,T,T);
  if (ch==='~') { c.strokeStyle='rgba(255,255,255,.55)'; c.lineWidth=2;
    for(let i=0;i<2;i++){const wy=py+18+i*26+Math.sin(frame/28+x+y+i)*2;c.beginPath();c.arc(px+18,wy,9,Math.PI*.15,Math.PI*.85);c.stroke();c.beginPath();c.arc(px+44,wy,9,Math.PI*.15,Math.PI*.85);c.stroke();} }
  if (ch==='^') { c.fillStyle='#d9b96e'; c.beginPath(); c.moveTo(px+6,py+52); c.quadraticCurveTo(px+32,py+8,px+58,py+52); c.closePath(); c.fill();
    c.strokeStyle='#b8933f'; c.stroke(); text(c,'▲',px+32,py+30,15,'#8a6a1c','center',true); }
  if (ch==='f') { c.fillStyle='#8a5a2c'; c.fillRect(px+29,py+30,6,24);
    c.strokeStyle='#2e8b57'; c.lineWidth=5; c.lineCap='round';
    for(const a of[-2.6,-1.9,-1.2,-.5,.2]){c.beginPath();c.moveTo(px+32,py+32);c.quadraticCurveTo(px+32+Math.cos(a)*20,py+32+Math.sin(a)*20-8,px+32+Math.cos(a)*28,py+32+Math.sin(a)*28+4);c.stroke();}
    c.fillStyle='rgba(46,139,87,.18)'; c.fillRect(px,py,T,T); }
  if (ch==='#') { c.fillStyle='#7d8a99'; c.beginPath(); c.moveTo(px+8,py+56); c.lineTo(px+18,py+22); c.lineTo(px+34,py+10); c.lineTo(px+50,py+26); c.lineTo(px+57,py+56); c.closePath(); c.fill();
    c.fillStyle='#9fb0c0'; c.beginPath(); c.moveTo(px+18,py+22); c.lineTo(px+34,py+10); c.lineTo(px+38,py+34); c.lineTo(px+24,py+40); c.closePath(); c.fill(); }
  if (ch==='s') { c.fillStyle='#bfe8dd'; rr(c,px+12,py+12,40,40,8); c.fill(); c.strokeStyle='#2e9b8a'; c.lineWidth=2; c.stroke();
    text(c,'✚',px+32,py+33,26,'#177a68','center',true); }
  if (ch==='o') { c.fillStyle='#8a5a2c'; rr(c,px+18,py+16,28,38,7); c.fill(); c.fillStyle='#6e451f'; c.fillRect(px+18,py+26,28,5); c.fillRect(px+18,py+42,28,5);
    text(c,'✸',px+32,py+36,20,'#ffd75c','center',true); }
  c.strokeStyle='rgba(90,70,40,.18)'; c.lineWidth=1; c.strokeRect(px+.5,py+.5,T-1,T-1);
}

// Distinct silhouette per class: cloak, head, and the weapon that names the job.
export function drawUnitSprite(c, unit, cx, cy, scale=1, frame=0) {
  const k = CLASSES[unit.cls], bob = Math.sin(frame/18 + unit.id*1.7)*1.6;
  c.save(); c.translate(cx, cy+bob); c.scale(scale,scale);
  c.fillStyle='rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(0,22,17,6,0,0,7); c.fill();
  const big = unit.cls==='brute'||unit.cls==='captain'||unit.cls==='guardian';
  const bw = big?19:15;
  c.fillStyle=k.color; c.beginPath(); c.moveTo(-bw,22); c.quadraticCurveTo(-bw-2,-6,0,-14); c.quadraticCurveTo(bw+2,-6,bw,22); c.closePath(); c.fill();
  c.fillStyle=k.dark; c.fillRect(-bw,14,bw*2,8);
  c.fillStyle= unit.cls==='wraith' ? '#e8fbff' : '#f2c79b';
  c.beginPath(); c.arc(0,-17,big?10:9,0,7); c.fill();
  c.strokeStyle=k.dark; c.lineWidth=3.4; c.lineCap='round';
  const W2 = { // weapon strokes per class
    lancer:()=>{c.beginPath();c.moveTo(15,20);c.lineTo(15,-34);c.stroke();c.fillStyle='#f2b544';c.beginPath();c.moveTo(15,-34);c.lineTo(33,-28);c.lineTo(15,-21);c.closePath();c.fill();},
    archer:()=>{c.beginPath();c.arc(16,-6,17,-1.25,1.25);c.stroke();c.lineWidth=1.4;c.beginPath();c.moveTo(21,-22);c.lineTo(21,10);c.stroke();},
    tide:()=>{c.beginPath();c.moveTo(15,20);c.lineTo(15,-26);c.stroke();c.strokeStyle='#4db8e8';c.lineWidth=3;c.beginPath();c.arc(15,-31,7,0,5.2);c.stroke();},
    alchemist:()=>{c.fillStyle='#ef6a4a';c.beginPath();c.arc(16,2,9,0,7);c.fill();c.fillStyle='#ffd75c';c.beginPath();c.arc(16,-2,4,0,7);c.fill();},
    scout:()=>{c.fillStyle=k.dark;c.beginPath();c.moveTo(-11,-14);c.quadraticCurveTo(0,-34,11,-14);c.quadraticCurveTo(0,-20,-11,-14);c.fill();c.beginPath();c.moveTo(13,8);c.lineTo(26,-4);c.stroke();},
    guardian:()=>{c.fillStyle='#aebdd0';rr(c,6,-20,20,40,7);c.fill();c.strokeStyle=k.dark;c.lineWidth=2.4;c.stroke();text(c,'✦',16,0,15,'#41506a','center',true);},
    raider:()=>{c.beginPath();c.moveTo(13,10);c.quadraticCurveTo(28,2,25,-14);c.stroke();},
    slinger:()=>{c.beginPath();c.arc(16,-8,12,-.4,2.6);c.stroke();c.fillStyle='#e08a4a';c.beginPath();c.arc(24,-16,4.5,0,7);c.fill();},
    brute:()=>{c.lineWidth=6;c.beginPath();c.moveTo(16,14);c.lineTo(27,-16);c.stroke();c.fillStyle=k.dark;c.fillRect(19,-26,17,12);},
    hexer:()=>{c.beginPath();c.moveTo(15,20);c.lineTo(15,-24);c.stroke();c.fillStyle='#7de08a';c.beginPath();c.arc(15,-29,6,0,7);c.fill();},
    sapper:()=>{c.fillStyle='#3a3a44';c.beginPath();c.arc(16,4,10,0,7);c.fill();c.strokeStyle='#ffd75c';c.lineWidth=2;c.beginPath();c.moveTo(16,-6);c.quadraticCurveTo(22,-14,26,-12);c.stroke();},
    wraith:()=>{c.fillStyle='rgba(200,240,255,.85)';c.beginPath();c.moveTo(-14,22);c.quadraticCurveTo(-16,-16,0,-24);c.quadraticCurveTo(16,-16,14,22);c.lineTo(7,15);c.lineTo(0,22);c.lineTo(-7,15);c.closePath();c.fill();},
    captain:()=>{c.fillStyle='#26324a';c.fillRect(-13,-30,26,7);c.beginPath();c.moveTo(-13,-30);c.quadraticCurveTo(0,-42,13,-30);c.closePath();c.fill();text(c,'☠',0,-31,12,'#ffd75c','center',true);c.beginPath();c.moveTo(15,16);c.lineTo(29,-8);c.stroke();},
  };
  (W2[unit.cls]||W2.raider)();
  c.fillStyle='#16222e'; c.beginPath(); c.arc(-3.4,-18,1.7,0,7); c.arc(3.4,-18,1.7,0,7); c.fill();
  c.restore();
}

function drawUnitHud(c, unit, state) {
  const [cx, cy] = tileCenter(unit.x, unit.y);
  const active = state.activeId === unit.id && state.screen==='battle';
  if (active) { c.strokeStyle = unit.side==='hero' ? '#ffe066' : '#ff6b6b'; c.lineWidth=3.5;
    rr(c, VIEW.bx+unit.x*64+3, VIEW.by+unit.y*64+3, 58, 58, 10); c.stroke(); }
  // HP bar + shield segment + AP pips + status tags
  const w=46, x=cx-w/2, y=cy+25;
  c.fillStyle='rgba(10,18,28,.85)'; rr(c,x-2,y-2,w+4,10,4); c.fill();
  c.fillStyle='#3a4656'; c.fillRect(x,y,w,6);
  c.fillStyle= unit.side==='hero' ? '#57c785' : '#e05252';
  c.fillRect(x,y,w*Math.max(0,unit.hp/unit.maxHp),6);
  if (unit.shield>0){c.fillStyle='#9adbe8';c.fillRect(x,y,Math.min(w,w*unit.shield/unit.maxHp),3);}
  text(c,`${unit.hp}`,cx,y+3,10,'#fff','center',true);
  if (unit.side==='hero') for(let i=0;i<2;i++){c.fillStyle=i<unit.ap?'#ffe066':'rgba(255,255,255,.25)';c.beginPath();c.arc(cx-8+i*16,cy-30,4.4,0,7);c.fill();}
  const tags=[]; if(unit.status.burn)tags.push(['🔥','#ef6a4a']); if(unit.status.poison)tags.push(['☣','#7de08a']);
  if(unit.status.stun)tags.push(['✦STUN','#ffd75c']); if(unit.status.root)tags.push(['⚓ROOT','#9adbe8']);
  if(unit.overwatch)tags.push(['◎OW','#ffe066']);
  tags.forEach(([t,col],i)=>text(c,t,cx-22+i*30,cy-40,11,col,'left',true));
}

export function drawTurnOrderBar(c, state) {
  text(c,'TURN ORDER',18,30,13,'#8fb8d8','left',true);
  const order = state.order.filter(id=>state.units.find(u=>u.id===id&&u.hp>0));
  order.slice(0,14).forEach((id,i)=>{
    const u=state.units.find(v=>v.id===id), x=112+i*47, y=30;
    c.fillStyle= state.activeId===id ? '#ffe066' : (u.side==='hero'?'rgba(87,199,133,.3)':'rgba(224,82,82,.3)');
    rr(c,x-20,y-20,40,40,9); c.fill();
    if(state.activeId===id){c.strokeStyle='#fff';c.lineWidth=2;c.stroke();}
    drawUnitSprite(c,u,x,y+8,.62,state.frame);
    text(c,`${u.hp}`,x,y+17,10,'#10202f','center',true);
  });
  text(c,`ROUND ${state.round}`,800,30,17,'#ffe066','left',true);
  text(c,`SCORE ${state.score}`,920,30,17,'#eaf3fb','left',true);
  text(c,state.mission?.name||'',1262,30,16,'#8fb8d8','right',true);
}

export function drawForecastPanel(c, state, f, attacker, target) {
  const x=800,y=470,w=462;
  panel(c,x,y,w,150,'rgba(46,22,22,.94)');
  text(c,`FORECAST — ${CLASSES[attacker.cls].name} → ${CLASSES[target.cls].name}`,x+16,y+24,16,'#ffb3a0','left',true);
  text(c,`${f.hit}%`,x+70,y+72,44,f.hit>=75?'#7de08a':f.hit>=55?'#ffe066':'#ff8a7a','center',true);
  text(c,'HIT',x+70,y+104,12,'#cfe2f2','center',true);
  text(c,`Damage ${f.dmgMin}–${f.dmgMax}${f.kills?'  ·  LETHAL':''}`,x+150,y+58,19,'#fff','left',true);
  text(c,f.reasons.length?f.reasons.join(' · '):'clear shot, no modifiers',x+150,y+86,14,'#ffd9a0');
  text(c,f.counter?`Counterattack if it survives: ${f.counter} dmg`:'No counterattack',x+150,y+112,14,'#cfe2f2');
  text(c,'Click target to attack · right-click / Esc to cancel',x+16,y+136,13,'#8fb8d8');
}

export function drawSidePanel(c, state, buttons) {
  const x=800,w=462; let y=66;
  panel(c,x,y,w,196);
  text(c,state.mission.name,x+16,y+24,20,'#ffe066','left',true);
  text(c,'🎯 '+state.mission.objective,x+16,y+50,15,'#eaf3fb');
  wrap(c,state.hint||state.mission.intro,x+16,y+76,w-32,14,'#b9d2e8',19);
  const foes=state.units.filter(u=>u.side==='foe'&&u.hp>0).length, heroes=state.units.filter(u=>u.side==='hero'&&u.hp>0).length;
  text(c,`Heroes ${heroes}   ·   Raiders left ${foes}   ·   Seed ${state.seed}`,x+16,y+176,14,'#8fb8d8');
  y+=208; panel(c,x,y,w,182);
  const u=state.units.find(v=>v.id===(state.hoverUnitId??state.activeId));
  if(u){ const k=CLASSES[u.cls];
    drawUnitSprite(c,u,x+44,y+52,1.15,state.frame);
    text(c,k.name,x+94,y+30,20,k.color,'left',true);
    text(c,`${u.side==='hero'?'Reefbanner hero':'Reefraider'} · ${k.role}`,x+94,y+54,14,'#b9d2e8');
    text(c,`HP ${u.hp}/${u.maxHp}${u.shield?` +${u.shield} shield`:''}   Move ${k.move}   Range ${k.range[0]}–${k.range[1]}   Dmg ${k.dmg}   Hit ${k.hit}%`,x+16,y+92,15,'#eaf3fb');
    text(c,`★ ${k.ability}${u.cooldown?` (ready in ${u.cooldown})`:''}`,x+16,y+118,15,'#ffe066','left',true);
    wrap(c,k.abilityText||'',x+16,y+142,w-32,14,'#cfe2f2',18);
  }
  // action buttons
  const acts=[['ability','★ Ability Q'],['overwatch','◎ Overwatch W'],['wait','Wait'],['undo','↩ Undo U'],['end','End turn E ⏭'],['help','? Help H'],['menu','☰ Menu'],['mute','♪ Sound M']];
  acts.forEach(([id,label],i)=>{
    const bx=x+(i%4)*117, by=636+Math.floor(i/4)*38;
    const enabled = state.screen==='battle' && state.phase==='player';
    panel(c,bx,by,110,32, id==='end'?'rgba(120,80,16,.95)':'rgba(20,44,68,.95)');
    text(c,label,bx+55,by+17,12.5,enabled||id==='menu'||id==='help'?'#fff':'#7d93a8','center',true);
    buttons.push({id,x:bx,y:by,w:110,h:32});
  });
}

export function drawBattle(c, state) {
  const g=c.createLinearGradient(0,0,0,720); g.addColorStop(0,'#0d2036'); g.addColorStop(1,'#081522');
  c.fillStyle=g; c.fillRect(0,0,1280,720);
  const buttons=[];
  drawTurnOrderBar(c,state);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)drawTerrainTile(c,state.map[y][x],x,y,state.frame);
  // overlays under units: move tiles, attack range, ability area
  for(const t of state.moveTiles||[]){c.fillStyle='rgba(28,116,255,.45)';rr(c,VIEW.bx+t.x*64+4,VIEW.by+t.y*64+4,56,56,9);c.fill();
    c.strokeStyle='rgba(160,210,255,.9)';c.lineWidth=1.6;c.stroke();}
  for(const t of state.rangeTiles||[]){c.strokeStyle='rgba(255,90,80,.85)';c.lineWidth=2.4;rr(c,VIEW.bx+t.x*64+6,VIEW.by+t.y*64+6,52,52,9);c.stroke();
    text(c,'⌖',VIEW.bx+t.x*64+32,VIEW.by+t.y*64+14,15,'#ff8a7a','center',true);}
  for(const t of state.abilityTiles||[]){c.fillStyle='rgba(180,110,255,.34)';rr(c,VIEW.bx+t.x*64+4,VIEW.by+t.y*64+4,56,56,9);c.fill();}
  if(state.hoverTile){const{x,y}=state.hoverTile;c.strokeStyle='#fff';c.lineWidth=2.4;rr(c,VIEW.bx+x*64+2,VIEW.by+y*64+2,60,60,10);c.stroke();
    const terr=TERRAIN[state.map[y][x]]; if(terr.note)text(c,`${terr.name}: ${terr.note}`,18,652,14,'#ffd9a0');}
  if(state.pathPreview?.length>1){c.strokeStyle='#ffe066';c.lineWidth=4;c.setLineDash([2,9]);c.lineCap='round';c.beginPath();
    state.pathPreview.forEach(([x,y],i)=>{const[cx,cy]=tileCenter(x,y);i?c.lineTo(cx,cy):c.moveTo(cx,cy);});c.stroke();c.setLineDash([]);}
  const sorted=[...state.units.filter(u=>u.hp>0)].sort((a,b)=>a.y-b.y);
  for(const u of sorted){const[cx,cy]=tileCenter(u.x,u.y);const px=u.px??cx,py=u.py??cy;
    if(u.side==='foe'){c.fillStyle='rgba(224,82,82,.22)';c.beginPath();c.ellipse(cx,cy+22,24,9,0,0,7);c.fill();}
    drawUnitSprite(c,u,px,py,1,state.frame); drawUnitHud(c,u,state);}
  for(const fx of state.fx||[]){const[cx,cy]=tileCenter(fx.x,fx.y);
    if(fx.type==='boom'){c.fillStyle=`rgba(255,${140+fx.t*3},40,${.75-fx.t/60})`;c.beginPath();c.arc(cx,cy,26+fx.t*2.2,0,7);c.fill();}
    if(fx.text)text(c,fx.text,cx,cy-44-fx.t*1.1,fx.big?24:16,fx.color||'#fff','center',true);}
  // battle log strip
  panel(c,18,664,768,48,'rgba(10,22,36,.9)');
  (state.log||[]).slice(-2).forEach((line,i)=>text(c,line,30,680+i*20,14,i?'#eaf3fb':'#8fb8d8'));
  drawSidePanel(c,state,buttons);
  if(state.forecast)drawForecastPanel(c,state,state.forecast.f,state.forecast.attacker,state.forecast.target);
  if(state.banner){c.fillStyle='rgba(6,14,24,.55)';c.fillRect(0,300,800,84);
    text(c,state.banner,400,342,state.banner.length>24?32:40,'#ffe066','center',true);}
  state.buttons=buttons;
}

export function drawMenu(c, state) {
  const g=c.createLinearGradient(0,0,0,720); g.addColorStop(0,'#0e2c47'); g.addColorStop(.6,'#14507a'); g.addColorStop(1,'#0a3552');
  c.fillStyle=g; c.fillRect(0,0,1280,720);
  // decorative island chain
  for(let i=0;i<9;i++){const x=70+i*140,y=560+Math.sin(i*1.4)*36;c.fillStyle='#e6cf9a';c.beginPath();c.ellipse(x,y,86,26,0,0,7);c.fill();
    c.strokeStyle='#2e8b57';c.lineWidth=5;c.lineCap='round';for(const a of[-2.4,-1.6,-.8]){c.beginPath();c.moveTo(x,y-8);c.quadraticCurveTo(x+Math.cos(a)*22,y-8+Math.sin(a)*22-8,x+Math.cos(a)*32,y-8+Math.sin(a)*32+6);c.stroke();}}
  c.fillStyle='rgba(255,255,255,.5)';
  for(let i=0;i<40;i++){const x=(i*173)%1280,y=600+(i*47)%110;c.fillRect(x,y,26,2.4);}
  text(c,'⚑ REEFBANNER TACTICS',640,74,56,'#ffe066','center',true);
  text(c,'Six heroes. One banner. Every tile a decision — cover, flanks, shoves, powder and tide.',640,118,19,'#d7ecfa','center');
  const buttons=[];
  text(c,'CAMPAIGN — 6 missions',70,168,17,'#8fd8ff','left',true);
  MISSIONS.forEach((m,i)=>{
    const x=70+(i%3)*258,y=192+Math.floor(i/3)*104;
    panel(c,x,y,244,92, state.unlocked>i?'rgba(16,44,68,.95)':'rgba(20,30,44,.8)');
    text(c,m.name,x+14,y+24,16.5,state.unlocked>i?'#fff':'#7d93a8','left',true);
    wrap(c,m.objective,x+14,y+50,216,13.5,'#b9d2e8',17);
    if(state.stars?.[m.id])text(c,'★'.repeat(state.stars[m.id])+'☆'.repeat(3-state.stars[m.id]),x+14,y+80,15,'#ffe066');
    else if(state.unlocked<=i)text(c,'🔒 finish the mission before',x+14,y+80,12.5,'#7d93a8');
    buttons.push({id:'mission:'+i,x,y,w:244,h:92});
  });
  const modes=[['skirmish','⚔ Skirmish (seeded)'],['daily','📅 Daily Seed'],['endless','🌊 Endless Waves'],['help','? How to play']];
  modes.forEach(([id,label],i)=>{const x=70+i*196,y=418;panel(c,x,y,184,46,'rgba(120,80,16,.92)');
    text(c,label,x+92,y+24,15.5,'#fff','center',true);buttons.push({id,x,y,w:184,h:46});});
  text(c,`Seed ${state.seed} — press R for a new seed. Same seed = same battle, same dice.`,70,492,14.5,'#b9d2e8');
  // hero roster cards
  HEROES.forEach((cls,i)=>{const k=CLASSES[cls],x=880,y=160+i*76;
    panel(c,x,y,340,66,'rgba(12,30,50,.92)');
    drawUnitSprite(c,{cls,id:i,side:'hero'},x+36,y+38,.95,state.frame);
    text(c,k.name,x+70,y+20,16,k.color,'left',true);
    text(c,`★ ${k.ability} · ${k.role}`,x+70,y+42,13.5,'#d7ecfa');});
  text(c,'Click / arrows + Enter · Q ability · W overwatch · E end turn · U undo · H help · M mute',640,690,15,'#b9d2e8','center');
  state.buttons=buttons;
}

export function drawEndScreen(c, state) {
  drawBattle(c,state);
  c.fillStyle='rgba(5,12,22,.72)'; c.fillRect(0,0,1280,720);
  panel(c,340,150,600,420,'rgba(13,32,52,.97)');
  const win=state.result==='win';
  text(c,win?'⚑ VICTORY':'☠ THE BANNER FALLS',640,214,46,win?'#ffe066':'#ff8a7a','center',true);
  if(win)text(c,'★'.repeat(state.starsEarned)+'☆'.repeat(3-state.starsEarned),640,268,44,'#ffe066','center',true);
  wrap(c,state.endText||'',420,win?312:272,440,16,'#d7ecfa',23);
  text(c,`Score ${state.score}   ·   Rounds ${state.round} (par ${state.mission.par})   ·   Heroes standing ${state.units.filter(u=>u.side==='hero'&&u.hp>0).length}/6`,640,410,16,'#eaf3fb','center',true);
  const buttons=[];
  [['next',win?'Next mission ⏭':'Retry mission'],['menu','☰ Menu'],['again','↻ Replay']].forEach(([id,label],i)=>{
    const x=390+i*176;panel(c,x,470,164,48,'rgba(120,80,16,.95)');text(c,label,x+82,495,16,'#fff','center',true);
    buttons.push({id,x,y:470,w:164,h:48});});
  state.buttons=buttons;
}

export function drawHelp(c, state) {
  c.fillStyle='rgba(5,12,22,.82)'; c.fillRect(0,0,1280,720);
  panel(c,190,60,900,600,'rgba(13,32,52,.98)');
  text(c,'HOW TO PLAY — REEFBANNER TACTICS',640,104,30,'#ffe066','center',true);
  const lines=[
    'Turn order is by speed (top bar). On a hero turn you have 2 AP: move, attack, ability, overwatch — in any order.',
    'Click a hero, then a blue tile to move (dotted path preview). Click a red ⌖ foe to attack; hover first for the forecast:',
    'hit %, damage range, cover/flank/high-ground reasons, and the counterattack you would take. No hidden dice.',
    '🌴 Palm grove = cover (-20% to be hit).  ▲ High dune = +10% hit, +1 range.  ~ Shallows cost 2 to cross.',
    '✚ Tide shrine heals 4 at turn start.  ✸ Powder barrels explode for 8 in a 3x3 — shoot them from a safe distance!',
    'Flank: two heroes beside one foe = +15% hit, and the Scout backstabs for +6. Shove foes into rock/water to Stun.',
    'Abilities combo: root with the Archer, splash Burn with the Alchemist, pull a wounded ally out with the Tidecaller,',
    'shield the line with the Guardian, then finish with the Lancer. Overwatch (W) shoots the first foe that moves in range.',
    'Status: 🔥 Burn and ☣ Poison tick 3/turn, ✦ Stun skips a turn, ⚓ Root stops movement. Undo (U) refunds a move.',
    'Win by defeating every raider (or Captain Vesskar). Stars: win fast, keep heroes standing. Seed = same battle + dice.',
    'Keys: arrows/WASD cursor · Enter/Space confirm · Q ability · W overwatch · E end turn · U undo · H help · M mute.',
  ];
  lines.forEach((l,i)=>text(c,l,230,152+i*38,16.5,i%2?'#d7ecfa':'#eaf3fb'));
  panel(c,540,596,200,44,'rgba(120,80,16,.95)');text(c,'Close (H / Esc)',640,619,16,'#fff','center',true);
  state.buttons=[{id:'closeHelp',x:540,y:596,w:200,h:44}];
}
