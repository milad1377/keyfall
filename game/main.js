// Main: one job — boot KEYFALL. Build the game, then either open its
// how-to-play screen or a deterministic screenshot state (?shot=start|play|end).
import { createGame } from './game.js';
import { applyShot } from './shots.js';

const game = createGame(document);
applyShot(game);
