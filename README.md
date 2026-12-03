# KEYFALL — the key-letter word cascade

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

An original word game built for make.fun's “Build a Word Game People Want to Play” bounty, $100 in USDC.

## The game

Letters rain down on a 6×6 board. Each round has a **key letter** — every word you spell must contain it, and key tiles score double. Click tiles next to each other (or type the letters) to build a word of 3+ letters, then spell it: the word vanishes, the letters above cascade down, and fresh letters drop in from the top. Three rounds of 75 seconds, a new key letter each round, with long-word and streak bonuses and two board shuffles per round.

## Play it

Serve `game/` with any static HTTP server and open `game/index.html` in desktop Chrome — no install, no network, keyboard and mouse. For example:

```sh
cd game && python3 -m http.server 8080
```

## Files

- `game/index.html` — the page shell
- `game/styles.css` — all styling
- `game/main.js` — boot
- `game/game.js` — rounds, timer, scoring, selection, screens
- `game/grid.js` — the 6×6 board, adjacency, cascade refill
- `game/letters.js` — letter values, draw frequencies, seeded random
- `game/words.js` — the 2,500-word list the game accepts
- `game/audio.js` — synthesized WebAudio sounds (no sound files)
- `game/shots.js` — deterministic screenshot states (`?shot=start|play|end`)
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — 3 screenshots of the game: how to play, a round in progress, the final score
