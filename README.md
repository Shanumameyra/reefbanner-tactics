# ⚑ Reefbanner Tactics

![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)
![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Shanumameyra/reefbanner-tactics/rank.svg)
![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Shanumameyra/reefbanner-tactics/reward.svg)

A complete, original turn-based tactics game that plays offline in a desktop
browser from its own static files. Built for the make.fun bounty
[Make the best turn-based tactics game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

**Six heroes. One banner. Every tile a decision.**

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

No build step, no network requests, no assets to download — the whole game is
`game/index.html` plus the ES modules under `game/src/`.

## What's inside

- **6 hero classes** with distinct silhouettes and signature abilities:
  Banner Lancer (shove into rock/water to Stun), Reef Archer (pinning root),
  Tidecaller (heal + pull), Ember Alchemist (3×3 burn flask), Gale Scout
  (dash + backstab), Stone Guardian (shield wall + taunt).
- **7 raider kinds**, including Mist Wraiths that step through your line and
  Captain Vesskar, whose Broadside punishes any 3×3 you bunch up in.
- **6 campaign missions** on hand-built island maps, plus seeded **Skirmish**,
  **Daily Seed**, and **Endless Waves** modes. Same seed = same battle, same dice.
- **Terrain that changes the plan**: palm-grove cover (−20% to be hit), high
  dunes (+10% hit, +1 range), shallows that cost 2 and Stun the shoved, tide
  shrines that heal, and powder barrels that explode for 8 in a 3×3.
- **Honest forecasts**: hover any foe to see hit %, damage range, every
  modifier named (cover / flank / high ground / rooted), lethality, and the
  counterattack you would take. Misses report the roll and why.
- **Initiative turn order** by speed, 2 AP per activation in any order,
  overwatch, undo-move, status effects (burn, poison, stun, root), flanking,
  stars, score, tutorial hints, synthesized WebAudio music and effects.
- **Enemy AI** that scores every reachable destination × target pair: kills,
  expected damage, cover, high ground, healer-hunting, taunt, barrel safety.

## Controls

Click a hero → blue tiles move (dotted path preview) → red ⌖ foes attack.
`Q` ability · `W` overwatch · `E` end turn · `U` undo · `H` help · `M` mute ·
arrow keys + Enter work too.

## Structure

`game/src/` is split one job per file: `classes.js` (units/terrain),
`missions.js` (maps/modes), `pathfinding.js` (A\* + move range),
`combat.js` (forecast/damage/status), `ai.js` (utility AI), `render.js`
(canvas board/HUD/screens), `audio.js` (synth), `rng.js` (seeded SplitMix32),
`shots.js` (screenshot staging), `main.js` (state/turns/input).
`main.ts` hands the entry in and writes the dossier via `vendor/makefun-game.ts`.

## License

MIT — see [LICENSE](LICENSE).
