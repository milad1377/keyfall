// Game: one job — the round flow. Turns, timer, scoring, selection, feedback and
// the start / between-round / end screens. The board itself lives in grid.js,
// the word list in words.js, the sounds in audio.js.
import { Grid, SIZE } from './grid.js';
import { WORDS } from './words.js';
import { valueOf, makeRng } from './letters.js';
import { Sound } from './audio.js';

export const ROUND_SECONDS = 75;
export const ROUNDS = 3;
export const SHUFFLES_PER_ROUND = 2;
// Key letters that keep the game friendly: common letters, so words are findable.
export const KEY_POOL = ['A', 'E', 'R', 'S', 'T', 'N', 'L', 'O', 'I', 'C', 'D', 'P', 'M', 'H', 'G', 'B'];
const LENGTH_BONUS = { 3: 0, 4: 2, 5: 5, 6: 9, 7: 14, 8: 20 };

export function scoreWord(word, keyLetter, streak) {
  let sum = 0;
  for (let i = 0; i < word.length; i++) {
    let v = valueOf(word[i]);
    if (word[i] === keyLetter) v *= 2;
    sum += v;
  }
  const lengthBonus = LENGTH_BONUS[Math.min(word.length, 8)] ?? 20;
  const streakBonus = Math.min(15, 3 * Math.max(0, streak - 1));
  return sum + lengthBonus + streakBonus;
}

export function createGame(doc) {
  const $ = (id) => doc.getElementById(id);
  const els = {
    round: $('roundLabel'), score: $('scoreLabel'), time: $('timeLabel'), streak: $('streakLabel'),
    key: $('keyLetter'), grid: $('grid'), word: $('currentWord'), points: $('wordPoints'),
    spell: $('spellBtn'), clear: $('clearBtn'), shuffle: $('shuffleBtn'), shuffleLeft: $('shuffleLeft'),
    feedback: $('feedback'), found: $('foundList'),
    help: $('helpBtn'), sound: $('soundBtn'), overlay: $('overlay'), panel: $('panel'),
  };
  const sound = new Sound();
  const rng = Math.random;

  const state = {
    screen: 'start', round: 1, keyLetter: 'A', grid: null,
    selection: [], score: 0, roundScore: 0, roundScores: [],
    found: [], best: null, streak: 0, shuffles: SHUFFLES_PER_ROUND,
    timeLeft: ROUND_SECONDS, timer: null, deadline: 0, usedKeys: [],
  };

  // ---------- rendering ----------
  function renderGrid(fresh = []) {
    els.grid.innerHTML = '';
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const ch = state.grid.letterAt(r, c);
        const b = doc.createElement('button');
        b.className = 'tile';
        b.dataset.r = r; b.dataset.c = c;
        b.setAttribute('role', 'gridcell');
        b.setAttribute('aria-label', `letter ${ch} row ${r + 1} column ${c + 1}`);
        if (ch === state.keyLetter) b.classList.add('key');
        const pos = state.selection.findIndex((p) => p.r === r && p.c === c);
        if (pos >= 0) {
          b.classList.add('sel');
          const ord = doc.createElement('span');
          ord.className = 'ord'; ord.textContent = String(pos + 1);
          b.appendChild(ord);
        }
        if (fresh.some((p) => p.r === r && p.c === c)) b.classList.add('drop');
        const letter = doc.createElement('span');
        letter.textContent = ch;
        b.appendChild(letter);
        const val = doc.createElement('span');
        val.className = 'val'; val.textContent = String(valueOf(ch));
        b.appendChild(val);
        b.addEventListener('click', () => clickTile(r, c, b));
        els.grid.appendChild(b);
      }
    }
  }

  function renderHud() {
    els.round.textContent = `${state.round} / ${ROUNDS}`;
    els.score.textContent = String(state.score);
    const t = Math.max(0, Math.ceil(state.timeLeft));
    els.time.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    els.time.classList.toggle('low', t <= 10 && state.screen === 'play');
    els.streak.textContent = `×${Math.max(1, state.streak)}`;
    els.key.textContent = state.keyLetter;
    els.shuffleLeft.textContent = String(state.shuffles);
    els.shuffle.disabled = state.shuffles <= 0 || state.screen !== 'play';
    const word = currentWord();
    els.word.textContent = word || '—';
    els.points.textContent = previewPoints(word);
  }

  function renderFound() {
    els.found.innerHTML = '';
    if (state.found.length === 0) {
      const li = doc.createElement('li');
      li.className = 'empty';
      li.textContent = 'No words yet — spell one!';
      els.found.appendChild(li);
      return;
    }
    for (const f of state.found) {
      const li = doc.createElement('li');
      const b = doc.createElement('b'); b.textContent = f.word;
      const s = doc.createElement('span'); s.textContent = `+${f.points}`;
      li.appendChild(b); li.appendChild(s);
      els.found.appendChild(li);
    }
  }

  function feedback(text, kind = '') {
    els.feedback.textContent = text;
    els.feedback.className = kind;
  }

  // ---------- selection ----------
  function currentWord() {
    return state.selection.map((p) => state.grid.letterAt(p.r, p.c)).join('');
  }

  function previewPoints(word) {
    if (word.length < 3) return '';
    if (!WORDS.has(word.toLowerCase())) return '';
    if (!word.includes(state.keyLetter)) return '';
    return `+${scoreWord(word, state.keyLetter, state.streak + 1)}`;
  }

  function clickTile(r, c, el) {
    if (state.screen !== 'play') return;
    const pos = state.selection.findIndex((p) => p.r === r && p.c === c);
    if (pos >= 0) {
      // Tapping a selected tile walks the word back to it (tapping the last one undoes it).
      state.selection = state.selection.slice(0, pos);
      sound.clear();
    } else if (state.selection.length === 0 || Grid.adjacent(state.selection[state.selection.length - 1], { r, c })) {
      state.selection.push({ r, c });
      sound.pick();
    } else {
      el.classList.add('shake');
      setTimeout(() => el.classList.remove('shake'), 260);
      return;
    }
    renderGrid();
    renderHud();
  }

  function typeLetter(ch) {
    if (state.screen !== 'play') return;
    const last = state.selection[state.selection.length - 1];
    const candidates = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (state.grid.letterAt(r, c) !== ch) continue;
        if (state.selection.some((p) => p.r === r && p.c === c)) continue;
        if (state.selection.length === 0 || Grid.adjacent(last, { r, c })) candidates.push({ r, c });
      }
    }
    if (candidates.length > 0) {
      state.selection.push(candidates[0]);
      sound.pick();
      renderGrid();
      renderHud();
    }
  }

  function clearSelection() {
    state.selection = [];
    renderGrid();
    renderHud();
  }

  // ---------- spelling ----------
  function submitWord() {
    if (state.screen !== 'play') return;
    const word = currentWord();
    if (word.length === 0) { feedback('Pick some tiles first — click letters next to each other.', 'bad'); return; }
    if (word.length < 3) { feedback(`"${word}" is too short — words need 3+ letters.`, 'bad'); sound.bad(); return; }
    if (!word.includes(state.keyLetter)) {
      feedback(`"${word}" has no ${state.keyLetter} — every word needs the key letter.`, 'bad');
      sound.bad();
      return;
    }
    if (!WORDS.has(word.toLowerCase())) {
      feedback(`"${word}" is not in the word list — try another.`, 'bad');
      sound.bad();
      state.streak = 0;
      renderHud();
      return;
    }
    const points = scoreWord(word, state.keyLetter, state.streak + 1);
    state.streak += 1;
    state.score += points;
    state.roundScore += points;
    state.found.unshift({ word, points });
    if (!state.best || points > state.best.points) state.best = { word, points };
    const path = [...state.selection];
    state.selection = [];
    // Vanish the used tiles, then cascade fresh letters in.
    for (const p of path) {
      const el = els.grid.querySelector(`[data-r="${p.r}"][data-c="${p.c}"]`);
      if (el) el.classList.add('vanish');
    }
    sound.good();
    if (points >= 30) sound.great();
    const praise = points >= 30 ? 'Huge word!' : points >= 18 ? 'Nice one!' : 'Good!';
    feedback(`${praise} ${word} +${points}${state.streak > 1 ? ` · streak ×${state.streak}` : ''}`, 'good');
    setTimeout(() => {
      const fresh = state.grid.cascadeOut(path);
      renderGrid(fresh);
      renderHud();
      renderFound();
      sound.cascade();
    }, 280);
    renderHud();
    renderFound();
  }

  // ---------- rounds & timer ----------
  function pickKeyLetter() {
    const pool = KEY_POOL.filter((k) => !state.usedKeys.includes(k));
    const k = pool[Math.floor(rng() * pool.length)];
    state.usedKeys.push(k);
    return k;
  }

  function startRound() {
    state.keyLetter = pickKeyLetter();
    state.grid = new Grid(rng, state.keyLetter);
    state.selection = [];
    state.found = [];
    state.roundScore = 0;
    state.streak = 0;
    state.shuffles = SHUFFLES_PER_ROUND;
    state.timeLeft = ROUND_SECONDS;
    state.screen = 'play';
    hideOverlay();
    renderGrid();
    renderHud();
    renderFound();
    feedback(`Round ${state.round}: every word must contain ${state.keyLetter}. Go!`);
    startTimer();
  }

  function startTimer() {
    stopTimer();
    state.deadline = Date.now() + state.timeLeft * 1000;
    state.timer = setInterval(() => {
      state.timeLeft = (state.deadline - Date.now()) / 1000;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        renderHud();
        endRound();
        return;
      }
      renderHud();
    }, 250);
  }

  function stopTimer() {
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
  }

  function endRound() {
    stopTimer();
    state.roundScores.push(state.roundScore);
    sound.roundEnd();
    if (state.round < ROUNDS) {
      const nextKey = KEY_POOL.find((k) => !state.usedKeys.includes(k)) ?? '?';
      showPanel(`
        <h2>Round ${state.round} done!</h2>
        <p class="big">+${state.roundScore} points</p>
        <div class="rows">
          <div class="cell"><span class="n">${state.found.length}</span><span class="l">WORDS</span></div>
          <div class="cell"><span class="n">${state.best ? state.best.word : '—'}</span><span class="l">BEST WORD</span></div>
          <div class="cell"><span class="n">${state.score}</span><span class="l">TOTAL</span></div>
        </div>
        <p>Next round's key letter is <span class="keyDemo">${nextKey}</span> — get ready!</p>
        <button class="primary" id="panelBtn">START ROUND ${state.round + 1}</button>`);
      state.screen = 'inter';
      $('panelBtn').addEventListener('click', () => { state.round += 1; startRound(); });
    } else {
      showEnd();
    }
  }

  // ---------- overlays ----------
  function showPanel(html) {
    els.panel.innerHTML = html;
    els.overlay.classList.remove('hidden');
  }

  function hideOverlay() { els.overlay.classList.add('hidden'); }

  function showStart() {
    state.screen = 'start';
    showPanel(`
      <h1>KEYFALL</h1>
      <p>The key-letter word cascade. Letters rain down — spell words before the clock runs out.</p>
      <ul class="rules">
        <li><b>The twist:</b> each round has a key letter <span class="keyDemo">A</span> — every word you spell <b>must contain it</b>. Key tiles score double.</li>
        <li><b>Spell:</b> click tiles next to each other (or type the letters) to build a word of 3+ letters, then SPELL IT.</li>
        <li><b>Cascade:</b> a spelled word vanishes and the letters above fall down — fresh letters drop in from the top.</li>
        <li><b>Score:</b> letter values + a bonus for long words + a streak bonus for words in a row. Rare letters pay more.</li>
        <li><b>Rounds:</b> 3 rounds of 75 seconds, a new key letter each round. Shuffle the board twice per round if you get stuck.</li>
      </ul>
      <button class="primary" id="panelBtn">▶ &nbsp;PLAY</button>
      <p>Keyboard: type letters to pick tiles · Enter spells · Backspace undoes · Esc clears</p>`);
    $('panelBtn').addEventListener('click', () => {
      state.round = 1; state.score = 0; state.roundScores = []; state.best = null; state.usedKeys = [];
      startRound();
    });
  }

  function showEnd() {
    state.screen = 'end';
    showPanel(`
      <h2>Game over!</h2>
      <p>Your final score</p>
      <p class="score">${state.score}</p>
      <div class="rows">
        <div class="cell"><span class="n">${state.best ? state.best.word : '—'}</span><span class="l">BEST WORD</span></div>
        <div class="cell"><span class="n">${state.best ? '+' + state.best.points : '—'}</span><span class="l">BEST WORD PTS</span></div>
        <div class="cell"><span class="n">${state.roundScores.join(' · ')}</span><span class="l">ROUNDS</span></div>
      </div>
      <p>${state.score >= 300 ? 'A cascade master — brilliant wordplay!' : state.score >= 180 ? 'Sharp spelling — the key letter never stood a chance.' : 'Good run — play again and chase the long words!'}</p>
      <button class="primary" id="panelBtn">↻ &nbsp;PLAY AGAIN</button>`);
    $('panelBtn').addEventListener('click', showStart);
  }

  // ---------- screenshot states (same code paths as live play) ----------
  // Mid-game: a fixed board with a visible word path, a score, words found and time left.
  function shotPlay(seed) {
    const shotRng = makeRng(seed);
    state.round = 1; state.score = 75; state.roundScores = []; state.best = { word: 'CASCADE', points: 28 };
    state.usedKeys = ['A']; state.keyLetter = 'A'; state.streak = 2; state.shuffles = 1;
    state.timeLeft = 41; state.screen = 'play';
    state.grid = new Grid(shotRng, 'A');
    // Lay GARDEN along a snake path at the top left so the word is really there.
    const garden = [[0, 0, 'G'], [0, 1, 'A'], [0, 2, 'R'], [1, 2, 'D'], [1, 1, 'E'], [1, 0, 'N']];
    for (const [r, c, ch] of garden) state.grid.cells[r][c] = ch;
    state.selection = garden.map(([r, c]) => ({ r, c }));
    state.found = [
      { word: 'CASCADE', points: 28 }, { word: 'BRAVE', points: 16 }, { word: 'PLANT', points: 13 },
      { word: 'GLOW', points: 10 }, { word: 'SAND', points: 8 },
    ];
    hideOverlay();
    renderGrid();
    renderHud();
    renderFound();
    feedback('Nice one! GARDEN +24 · streak ×3', 'good');
  }

  // Final screen with sample results.
  function shotEnd() {
    state.round = 3; state.score = 312; state.best = { word: 'CASCADE', points: 38 };
    state.roundScores = [104, 96, 112]; state.found = [];
    state.keyLetter = 'A'; state.timeLeft = 0; state.streak = 0; state.shuffles = 0;
    state.grid = new Grid(makeRng(7), 'A');
    state.screen = 'end';
    renderGrid();
    renderHud();
    renderFound();
    showPanel(`
      <h2>Game over!</h2>
      <p>Your final score</p>
      <p class="score">312</p>
      <div class="rows">
        <div class="cell"><span class="n">CASCADE</span><span class="l">BEST WORD</span></div>
        <div class="cell"><span class="n">+38</span><span class="l">BEST WORD PTS</span></div>
        <div class="cell"><span class="n">104 · 96 · 112</span><span class="l">ROUNDS</span></div>
      </div>
      <p>A cascade master — brilliant wordplay!</p>
      <button class="primary" id="panelBtn">↻ &nbsp;PLAY AGAIN</button>`);
    $('panelBtn').addEventListener('click', showStart);
  }

  // ---------- wiring ----------
  els.spell.addEventListener('click', submitWord);
  els.clear.addEventListener('click', () => { clearSelection(); sound.clear(); });
  els.shuffle.addEventListener('click', () => {
    if (state.screen !== 'play' || state.shuffles <= 0) return;
    state.shuffles -= 1;
    state.selection = [];
    state.grid.shuffle();
    renderGrid();
    renderHud();
    feedback(`Board shuffled — ${state.shuffles} shuffle${state.shuffles === 1 ? '' : 's'} left this round.`);
    sound.cascade();
  });
  els.help.addEventListener('click', () => { stopTimer(); showStart(); });
  els.sound.addEventListener('click', () => {
    sound.on = !sound.on;
    els.sound.textContent = `Sound: ${sound.on ? 'on' : 'off'}`;
  });
  doc.addEventListener('keydown', (e) => {
    if (state.screen !== 'play') return;
    if (e.key === 'Enter') { e.preventDefault(); submitWord(); }
    else if (e.key === 'Escape') { clearSelection(); }
    else if (e.key === 'Backspace') {
      e.preventDefault();
      state.selection.pop();
      renderGrid(); renderHud();
    } else if (/^[a-zA-Z]$/.test(e.key)) {
      typeLetter(e.key.toUpperCase());
    }
  });

  return {
    state,
    showStart,
    play: () => {
      state.round = 1; state.score = 0; state.roundScores = []; state.best = null; state.usedKeys = [];
      startRound();
    },
    shotPlay,
    shotEnd,
  };
}
