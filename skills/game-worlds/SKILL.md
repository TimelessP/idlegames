---
name: game-worlds
description: Seeded world generation, puzzles that are proven solvable, save files that survive updates, fair rules and AI opponents for browser games. Use it whenever you write or change procedural levels, maps, loot or daily content, random seeds, level solvers, difficulty, crafting or effect stacking, computer opponents, quests and triggers, or the save format - and whenever a player reports an unreachable item, a level that can't be finished, a save that changed after an update, an unfair enemy, or a quest that won't complete.
---

# Worlds, rules and saves

The player's world is a promise. It must be the same tomorrow, it must be possible to finish, and it must be fair. Each of these fails quietly, so build in the proof.

## Randomness that stays put

```js
const hashStr = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ h >>> 13) >>> 0; };
const rng = seed => { let a = hashStr(seed); return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const trees = rng(`${world.seed}/trees`), tile = (x, y) => rng(`${world.seed}/tile/${x},${y}`)();
```

- **One stream per subject.** If trees and chests share a stream, one more tree moves every chest in every existing save.
- **Hash by position** for anything that can be asked for in any order (tiles, chunks), so walking a different way gives the same world.
- Never `Math.random()` in anything saved or shared. Use it for sparks.
- Write the seed where a player and a bug report can show it.

## Saves that outlive updates

A save usually holds the seed and what the player changed, so **the generator is part of the save format**.

- The order and number of random calls in an existing generator are frozen once people have played it. New content gets **its own stream, a fixed id, and is generated last.**
- Refer to things by stable id, never by index in a list that can grow.
- Merge over defaults at load (see `single-file-game`). For content that arrives in an update, place it when an old save loads, away from where the player has built.
- Rounding bites: positions saved to 1 cm no longer meet within a tolerance of 1 mm. Choose tolerances *after* deciding how you save, snap to shared points at load, and be forgiving.
- Keep a save from each release, and load them all before each delivery. The player's own save, if they offer it, is the best test there is.

## Proof that it can be finished

A generator that is "nearly always" right is wrong for somebody every day.

1. Write a solver that plays by the *player's* rules: reach, jump, carrying, what a key opens, what can be seen. Run it over hundreds of seeds and all sizes.
2. Have it walk real geometry: can the body pass this gap, is the ledge in reach, is the button behind a wall? A solver over an abstract graph proves the graph.
3. **Don't let the proof share code with the thing it proves.** When both used the same wrong assumption (that a door opened inwards), they agreed, and the level could not be finished. Measure from the final world.
4. If a placement fails, fix it or throw with the seed. A silent `continue` in a generator is an item that doesn't exist, and a quest that can't end.
5. Ship the check: a test link that runs the solver on the current world, or a hint built on the same solver, so players can't be stuck without help.

For A* with weighted terrain, the heuristic must use the *cheapest* cost per step, or the path is not the shortest.

## Triggers and quests

- Let an action depend on **the state of the thing itself** (this door is locked), not on global progress (chapter 3). Players do things in another order.
- Ask, for every step: what if it is already done, done twice, done before the quest was given, or the item was sold, dropped or destroyed?
- Make taking, opening and delivering idempotent.
- One clock per source for temporary effects. Two of the same kind refresh, different kinds add up, and there is a ceiling. Decide it once, in one function.
- Seasonal versions: wrap the one function that differs, don't scatter `if (december)`. Give a test link for the date, and decide what happens when the season ends halfway.

## Fairness

- **Same rules for both sides.** The computer pays, builds, sees and shoots through the same functions as the player, with the same start. Code that asks "is this the player's team?" belongs to display only (messages, sounds, fog).
- **Difficulty is how well it thinks:** reaction time, how often it looks, how far it plans, how it aims, what mistakes it makes. Never secret money or damage. Put the numbers in one table that the settings page can show.
- Units may act on their own in simple ways, the same for both sides. Strategy belongs to the general.
- Test by letting two computer players of the same level play each other, sides swapped, over many seeds. Near half each is fair. A higher level should beat a lower one clearly.
- **Match the mood.** A calm game has no twitch test, no countdown and no way to lose an evening's work. Measure the gist, not the hand: accept what was clearly meant, and let quality show in the result, not in a fail.

## Speed of simulation

Step the world in fixed steps, with a limit on how many can be made up after a pause. Use a spatial hash for "who is near". Spread thinking over frames (a few units each). Freeze what no one can see, and catch up with a formula rather than by replaying.

For tests and tuning, build cheats in as a small object (`CHEATS.give`, `.goto`, `.skip`), working through the normal functions, and list them in the leading comment.
