// Grid: one job — the 6x6 letter board. Holds letters, tests adjacency, removes
// spelled words and cascades the letters above down, refilling from the top.
// A board of purely random letters rarely holds a word, so every fresh board
// is seeded with real words first (and every cascade sprinkles in one more):
// the player can always find something to spell.
import { drawLetter } from './letters.js';
import { WORDS } from './words.js';

export const SIZE = 6;
const SEEDED_WORDS_PER_BOARD = 3;

export class Grid {
  constructor(rng, keyLetter) {
    this.rng = rng;
    this.keyLetter = keyLetter;
    this.cells = [];
    for (let r = 0; r < SIZE; r++) this.cells.push(new Array(SIZE).fill(null));
    this.seedWords(SEEDED_WORDS_PER_BOARD);
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (this.cells[r][c] === null) this.cells[r][c] = drawLetter(rng);
      }
    }
    this.ensureKeyLetters(4);
  }

  letterAt(r, c) { return this.cells[r][c]; }

  keyCount() {
    let n = 0;
    for (const row of this.cells) for (const ch of row) if (ch === this.keyLetter) n++;
    return n;
  }

  // Make sure the board never starves the player of the key letter: if fewer
  // than `min` key tiles are on the board, turn random plain tiles into key tiles.
  ensureKeyLetters(min) {
    let guard = 0;
    while (this.keyCount() < min && guard++ < 200) {
      const r = Math.floor(this.rng() * SIZE);
      const c = Math.floor(this.rng() * SIZE);
      if (this.cells[r][c] !== this.keyLetter) this.cells[r][c] = this.keyLetter;
    }
  }

  static adjacent(a, b) {
    return Math.abs(a.r - b.r) <= 1 && Math.abs(a.c - b.c) <= 1 && !(a.r === b.r && a.c === b.c);
  }

  // Words the board can be seeded with: short words that contain the key
  // letter, so every one of them is spellable for points.
  seedWordList() {
    const list = [];
    for (const w of WORDS) {
      if (w.length >= 3 && w.length <= 5 && w.includes(this.keyLetter.toLowerCase())) list.push(w);
    }
    return list;
  }

  pickSeedWord(list) {
    return list[Math.floor(this.rng() * list.length)].toUpperCase();
  }

  // Lay one word along a random walk. On an empty board it only writes into
  // empty cells (or cells that already hold the same letter); after a cascade
  // it may overwrite, so a fresh word always lands.
  placeWord(word, overwrite) {
    for (let attempt = 0; attempt < 80; attempt++) {
      let r = Math.floor(this.rng() * SIZE);
      let c = Math.floor(this.rng() * SIZE);
      const path = [{ r, c }];
      let ok = true;
      for (let i = 1; i < word.length; i++) {
        const last = path[path.length - 1];
        const options = [];
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (!dr && !dc) continue;
            const nr = last.r + dr, nc = last.c + dc;
            if (nr < 0 || nr >= SIZE || nc < 0 || nc >= SIZE) continue;
            if (path.some((p) => p.r === nr && p.c === nc)) continue;
            options.push({ r: nr, c: nc });
          }
        }
        if (options.length === 0) { ok = false; break; }
        path.push(options[Math.floor(this.rng() * options.length)]);
      }
      if (!ok) continue;
      if (!overwrite && !path.every((p, i) => this.cells[p.r][p.c] === null || this.cells[p.r][p.c] === word[i])) continue;
      path.forEach((p, i) => { this.cells[p.r][p.c] = word[i]; });
      return true;
    }
    return false;
  }

  seedWords(count) {
    const list = this.seedWordList();
    if (list.length === 0) return;
    const used = new Set();
    for (let i = 0; i < count; i++) {
      let word = this.pickSeedWord(list);
      let guard = 0;
      while (used.has(word) && guard++ < 10) word = this.pickSeedWord(list);
      used.add(word);
      this.placeWord(word, false);
    }
  }

  // After a cascade, plant one more spellable word so the board never dries up.
  sprinkleWord() {
    const list = this.seedWordList();
    if (list.length === 0) return;
    this.placeWord(this.pickSeedWord(list), true);
  }

  // Remove the cells of a spelled word, let the tiles above fall, and fill the
  // empty top cells with fresh letters. Returns the list of fresh cells so the
  // view can animate them dropping in.
  cascadeOut(path) {
    const gone = new Set(path.map((p) => p.r * SIZE + p.c));
    const fresh = [];
    for (let c = 0; c < SIZE; c++) {
      const kept = [];
      for (let r = SIZE - 1; r >= 0; r--) {
        if (!gone.has(r * SIZE + c)) kept.push(this.cells[r][c]);
      }
      let r = SIZE - 1;
      for (const ch of kept) { this.cells[r][c] = ch; r--; }
      while (r >= 0) {
        this.cells[r][c] = drawLetter(this.rng);
        fresh.push({ r, c });
        r--;
      }
    }
    this.ensureKeyLetters(3);
    this.sprinkleWord();
    return fresh;
  }

  // A fresh board: every tile re-rolled, words seeded, key letters guaranteed.
  shuffle() {
    for (let r = 0; r < SIZE; r++) this.cells[r] = new Array(SIZE).fill(null);
    this.seedWords(SEEDED_WORDS_PER_BOARD);
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (this.cells[r][c] === null) this.cells[r][c] = drawLetter(this.rng);
      }
    }
    this.ensureKeyLetters(4);
  }
}
