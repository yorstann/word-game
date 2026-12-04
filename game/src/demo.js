// demo.js — SYLLINK's deterministic demo states for the screenshots.
// One job: render a fixed moment of a game played by the greedy bot
// (always the best word, chained when possible) from a seeded bag, so
// every screenshot is reproducible from its seed alone. The cover and
// play shots also pre-select the best word the hand can play, so the
// tray shows a word being spelled instead of sitting empty.
import { WORDS_PER_GAME, newGame, playWord } from "./game.js";
import { findPlay } from "./words.js";

// Hand indices of the best playable word's tiles (for a chained word,
// the link tile is already in the tray, so only its remaining tiles
// are selected). Empty when the hand has no word to spell.
function bestSelection(state) {
  const found = findPlay(state.linkTile, state.hand);
  if (!found) return [];
  const need = found.chained ? found.tiles.slice(1) : found.tiles;
  const hand = [...state.hand];
  const idx = [];
  for (const t of need) {
    const i = hand.indexOf(t);
    if (i < 0) return [];
    idx.push(i);
    hand[i] = null;
  }
  return idx;
}

export function demoState(shot, seed = 1) {
  const state = newGame(seed);
  const plays = shot === "end" ? WORDS_PER_GAME : shot === "cover" ? 5 : shot === "play" ? 3 : 0;
  for (let i = 0; i < plays; i++) {
    const found = findPlay(state.linkTile, state.hand);
    if (!found) break;
    playWord(state, found.word);
  }
  if (shot === "cover" || shot === "play") {
    state.demoSelected = bestSelection(state);
    state.message = {
      text: `CHAIN x${Math.max(1, state.chainLength)} — your move! Chain from ${String(state.linkTile).toUpperCase()}.`,
      kind: "chain",
    };
  }
  if (shot === "start") state.phase = "start";
  return state;
}
