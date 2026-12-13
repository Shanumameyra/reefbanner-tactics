// Six campaign missions on hand-built 12x9 island maps, plus generated
// Skirmish / Daily Seed / Endless battles. Map legend lives in classes.js.
export const W = 12, H = 9;
export const MISSIONS = [
  { id:'m1', name:'1 · First Banner', objective:'Defeat every raider', par:5, seed:101,
    intro:'Raiders hit the ferry dock at dawn. Plant the banner: click a hero, move on blue tiles, strike red targets.',
    map:['............','..ff....ff..','..ff..##....','.....~~..o..','..^..~~.....','.....~~..ff.','..o.....ff..','....##......','............'],
    heroes:[[1,7],[2,8],[0,6],[3,8]], foes:[['raider',9,1],['raider',10,3],['slinger',10,0],['raider',8,5]] },
  { id:'m2', name:'2 · Grove Ambush', objective:'Defeat every raider', par:6, seed:202,
    intro:'Palm groves are cover (-20% to be hit). Flank a foe with two heroes for +15% hit. The Alchemist joins you.',
    map:['.ff......ff.','.ff..##..ff.','....f..f....','..o..~~..o..','.....~~.....','..^..~~..^..','.ff......ff.','.ff..ss..ff.','............'],
    heroes:[[1,8],[2,7],[0,6],[3,8],[1,6]], foes:[['raider',9,1],['slinger',11,2],['hexer',10,4],['raider',8,6],['sapper',11,7]] },
  { id:'m3', name:'3 · The Causeway', objective:'Hold the shrine: survive & defeat all', par:6, seed:303,
    intro:'One causeway, deep shallows either side. Shove raiders into the water to Stun them. Guardian joins: shield the line.',
    map:['~~~~....~~~~','~~~~.ff.~~~~','~~~~....~~~~','~~..#ss#..~~','~~........~~','~~~~....~~~~','~~~~.oo.~~~~','~~~~....~~~~','~~~~....~~~~'],
    heroes:[[5,8],[6,8],[4,7],[7,7],[5,6],[6,6]], foes:[['raider',5,0],['brute',6,1],['slinger',4,0],['hexer',7,0],['raider',6,3],['sapper',5,2]] },
  { id:'m4', name:'4 · Powder Reef', objective:'Defeat every raider', par:6, seed:404,
    intro:'The reef is stacked with powder barrels. One spark clears a 3x3 — yours or theirs. Mind the Sappers.',
    map:['..o....o....','.ff..##..ff.','....o.......','..^...~~..o.','......~~....','.o....~~..^.','....##......','.ff...o..ff.','............'],
    heroes:[[0,8],[1,7],[2,8],[3,7],[0,6],[2,6]], foes:[['sapper',9,1],['raider',10,3],['slinger',11,0],['wraith',8,5],['hexer',10,6],['raider',11,8]] },
  { id:'m5', name:'5 · Mistfall', objective:'Defeat every raider', par:7, seed:505,
    intro:'Mist Wraiths step through your line to hunt the back rank. Overwatch (W) punishes anything that moves in range.',
    map:['.ff...##....','....f....ff.','..##...o....','.....~~..^..','.o...~~.....','.....~~..ff.','..^......ff.','.ff..##.....','.....ss.....'],
    heroes:[[1,8],[2,7],[0,7],[3,8],[1,6],[4,8]], foes:[['wraith',9,1],['wraith',10,6],['brute',8,4],['hexer',11,2],['slinger',11,7],['raider',9,8]] },
  { id:'m6', name:'6 · Vesskar\'s Broadside', objective:'Sink Captain Vesskar', par:8, seed:606,
    intro:'Captain Vesskar broadsides a whole 3x3 every other turn — never bunch up. Burn, poison and flank the flagship crew.',
    map:['............','.ff......ff.','....##..##..','..o......o..','.....ss.....','..^......^..','....##..##..','.ff......ff.','............'],
    heroes:[[1,8],[2,7],[0,6],[3,8],[1,6],[4,8]],
    foes:[['captain',9,4],['brute',8,2],['hexer',10,1],['slinger',11,6],['wraith',8,7],['sapper',10,8],['raider',7,4]] },
];
// Deterministic generated battle for Skirmish / Daily / Endless waves.
export function generatedBattle(rng, wave = 1, endless = false) {
  const map = Array.from({length:H}, () => Array(W).fill('.'));
  const sprinkle = (ch, n, x0, x1) => { for (let i=0;i<n;i++){ const x=rng.range(x0,x1), y=rng.range(0,H-1); if(map[y][x]==='.') map[y][x]=ch; } };
  sprinkle('f', 8, 2, 9); sprinkle('#', 4, 3, 8); sprinkle('^', 3, 2, 9);
  sprinkle('o', 3, 4, 9); sprinkle('s', 1, 4, 7);
  for (let y=0;y<H;y++) if (rng.chance(55)) map[y][6] = '~';
  const kinds = ['raider','slinger','hexer','sapper','wraith','brute'];
  const count = endless ? Math.min(4 + wave, 10) : 6;
  const foes = [];
  for (let i=0;i<count;i++) {
    const kind = wave >= 3 && i === 0 ? 'captain' : kinds[rng.int(Math.min(kinds.length, 2 + wave))];
    foes.push([kind, rng.range(8,11), rng.range(0,H-1)]);
  }
  return { id: endless?'endless':'skirmish', name: endless?`Endless · Wave ${wave}`:'Skirmish',
    objective: endless?'Survive the wave — heroes heal 6 between waves':'Defeat every raider', par: 8,
    intro:'A seeded island. Same seed, same battle — share it and compare scores.',
    map: map.map(r=>r.join('')), heroes:[[1,8],[2,7],[0,6],[3,8],[1,6],[4,8]], foes };
}
