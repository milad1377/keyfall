// Letters: one job — the alphabet's numbers. Tile values, draw frequencies, seeded random.
// Values follow the familiar Scrabble-style scale: common letters are cheap, rare ones pay.
export const LETTER_VALUES = {
  A: 1, E: 1, I: 1, O: 1, N: 1, R: 1, T: 1, L: 1, S: 1, U: 1,
  D: 2, G: 2,
  B: 3, C: 3, M: 3, P: 3,
  F: 4, H: 4, V: 4, W: 4, Y: 4,
  K: 5,
  J: 8, X: 8,
  Q: 10, Z: 10,
};

// A bag of letters in rough English frequency: draw one at random and common
// letters turn up often, rare ones hardly ever. Counts add to 100.
export const LETTER_BAG =
  'EEEEEEEEEEEE' + // 12
  'AAAAAAAAA' +    // 9
  'IIIIIIIII' +    // 9
  'OOOOOOOO' +     // 8
  'NNNNNNN' +      // 7
  'RRRRRR' +       // 6
  'TTTTTT' +       // 6
  'LLLL' + 'SSSS' + 'UUUU' + // 4 each
  'DDDD' + 'GGGG' +          // 4 each
  'BB' + 'CC' + 'MM' + 'PP' + // 2 each
  'FF' + 'HH' + 'VV' + 'WW' + 'YY' + // 2 each
  'K' + 'J' + 'X' + 'Q' + 'Z';       // 1 each

// Small deterministic RNG (mulberry32) so screenshot states can be replayed exactly.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function drawLetter(rng) {
  return LETTER_BAG[Math.floor(rng() * LETTER_BAG.length)];
}

export function valueOf(letter) {
  return LETTER_VALUES[letter] ?? 1;
}
