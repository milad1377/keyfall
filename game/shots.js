// Shots: one job — the deterministic states the maker screenshots.
// ?shot=start shows the how-to-play screen, ?shot=play a round in progress
// with a word path lit up, ?shot=end the final score screen. Each is the real
// game put into that state through its own code paths; ?seed= fixes the board.
export function applyShot(game) {
  const q = new URLSearchParams(window.location.search);
  const shot = q.get('shot');
  const seed = Number(q.get('seed') || '1');
  if (shot === 'play') game.shotPlay(seed);
  else if (shot === 'end') game.shotEnd();
  else game.showStart();
}
