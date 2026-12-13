// Unit classes: six Reefbanner heroes and seven Reefraider enemy kinds.
// move = tiles per move action, range = [min,max] Manhattan attack range,
// ability = the signature skill each class brings to a combo.
export const CLASSES = {
  lancer:   { name:'Banner Lancer', glyph:'L', hp:26, move:4, range:[1,1], dmg:8,  hit:88, speed:6, color:'#f2b544', dark:'#8a5a12',
              ability:'Shove', abilityText:'Push a foe 2 tiles. Into rock or water: +4 damage and Stun.', role:'Front line · push' },
  archer:   { name:'Reef Archer', glyph:'A', hp:18, move:4, range:[2,4], dmg:7,  hit:84, speed:7, color:'#57c785', dark:'#1f6b41',
              ability:'Pinning Shot', abilityText:'Range 2-5, low damage, roots the target (Move 0 next turn).', role:'Ranged · root' },
  tide:     { name:'Tidecaller', glyph:'T', hp:19, move:4, range:[1,3], dmg:5,  hit:86, speed:5, color:'#4db8e8', dark:'#17648c',
              ability:'Mend & Pull', abilityText:'Heal an ally 9 and pull them 2 tiles toward safety.', role:'Support · heal/pull' },
  alchemist:{ name:'Ember Alchemist', glyph:'E', hp:18, move:3, range:[2,3], dmg:6, hit:82, speed:4, color:'#ef6a4a', dark:'#93301c',
              ability:'Ember Flask', abilityText:'Splash 3x3: 5 damage and Burn (3/turn) to everything inside.', role:'AoE · burn' },
  scout:    { name:'Gale Scout', glyph:'S', hp:20, move:6, range:[1,1], dmg:7,  hit:90, speed:9, color:'#b48ce8', dark:'#5d3796',
              ability:'Backstab', abilityText:'Dash through foes; striking a flanked foe deals +6 damage.', role:'Flanker · dash' },
  guardian: { name:'Stone Guardian', glyph:'G', hp:34, move:3, range:[1,1], dmg:7, hit:86, speed:3, color:'#d8dee8', dark:'#5d6a7d',
              ability:'Aegis Wall', abilityText:'Shield self + adjacent allies for 8. Taunts nearby foes.', role:'Tank · shield/taunt' },
  raider:   { name:'Reef Raider', glyph:'r', hp:20, move:4, range:[1,1], dmg:7,  hit:84, speed:6, color:'#e05252', dark:'#7d2222', ability:'Cutlass', role:'Melee' },
  slinger:  { name:'Coral Slinger', glyph:'c', hp:15, move:4, range:[2,4], dmg:6, hit:82, speed:7, color:'#e08a4a', dark:'#8a4d1c', ability:'Coral Shot', role:'Ranged' },
  brute:    { name:'Hull Brute', glyph:'B', hp:36, move:3, range:[1,1], dmg:10, hit:80, speed:3, color:'#b83a5e', dark:'#661c33', ability:'Slam', role:'Heavy melee' },
  hexer:    { name:'Brine Hexer', glyph:'h', hp:16, move:4, range:[2,3], dmg:5,  hit:86, speed:5, color:'#7de08a', dark:'#2f6b38', ability:'Brine Poison', role:'Poison' },
  sapper:   { name:'Powder Sapper', glyph:'p', hp:16, move:5, range:[1,2], dmg:6, hit:84, speed:8, color:'#e8d44d', dark:'#8a7a1c', ability:'Fuse Bomb', role:'Explosives' },
  wraith:   { name:'Mist Wraith', glyph:'w', hp:18, move:5, range:[1,1], dmg:8,  hit:88, speed:9, color:'#9adbe8', dark:'#3a6b7d', ability:'Mist Step', role:'Teleporter' },
  captain:  { name:'Captain Vesskar', glyph:'V', hp:52, move:4, range:[1,2], dmg:10, hit:86, speed:6, color:'#ffcf5c', dark:'#8a2c2c', ability:'Broadside', role:'BOSS · AoE broadside' },
};
export const HEROES = ['lancer','archer','tide','alchemist','scout','guardian'];
export const TERRAIN = {
  '.': { name:'Sand', cost:1, cover:0 },
  'f': { name:'Palm grove', cost:1, cover:20, note:'Cover: attackers -20% hit' },
  '^': { name:'High dune', cost:1, cover:0, high:true, note:'High ground: +10% hit, +1 range' },
  '~': { name:'Shallows', cost:2, cover:0, note:'Water: move cost 2, pushed foes Stun' },
  '#': { name:'Coral rock', cost:99, cover:0, blocked:true, note:'Blocked. Shove foes into it!' },
  's': { name:'Tide shrine', cost:1, cover:0, shrine:true, note:'Shrine: heal 4 at turn start' },
  'o': { name:'Powder barrel', cost:1, cover:0, barrel:true, note:'Barrel: explodes for 8 in 3x3' },
};
