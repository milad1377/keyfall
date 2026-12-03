// Audio: one job — the game's sounds, synthesized with WebAudio so the game
// ships no sound files and makes no network request.
export class Sound {
  constructor() {
    this.on = true;
    this.ctx = null;
  }

  _context() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  _tone(freq, start, dur, type = 'sine', vol = 0.12) {
    if (!this.on) return;
    const ctx = this._context();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, ctx.currentTime + start);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(ctx.currentTime + start);
    osc.stop(ctx.currentTime + start + dur);
  }

  pick() { this._tone(660, 0, 0.07, 'triangle', 0.08); }
  clear() { this._tone(330, 0, 0.08, 'triangle', 0.06); }
  good() { this._tone(523, 0, 0.09); this._tone(659, 0.07, 0.09); this._tone(784, 0.14, 0.16); }
  great() { this._tone(523, 0, 0.09); this._tone(659, 0.07, 0.09); this._tone(784, 0.14, 0.09); this._tone(1047, 0.21, 0.22); }
  bad() { this._tone(180, 0, 0.16, 'sawtooth', 0.07); }
  cascade() { this._tone(880, 0, 0.06, 'triangle', 0.05); this._tone(660, 0.05, 0.06, 'triangle', 0.05); }
  roundEnd() { this._tone(392, 0, 0.12); this._tone(523, 0.12, 0.12); this._tone(659, 0.24, 0.24); }
}
