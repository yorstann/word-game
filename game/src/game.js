// game.js — SYLLINK's rules and state (pure logic, no DOM).
// The twist: any dictionary word scores, but a word that STARTS with
// the previous word's LAST tile extends the chain, and its points are
// multiplied by the chain length. A game is 8 words; the player holds
// 8 syllable tiles, refilled from the bag after every play.
import { WORDS, buildBag, lookupWord, findPlay, tilePoints } from "./words.js";
import { makeRng, shuffle, randomSeed } from "./random.js";

export const HAND_SIZE = 8;
export const WORDS_PER_GAME = 8;
export const REDRAWS_PER_GAME = 1;
export const SPLICE_BONUS = 10; // a 3-tile word (6 letters) earns +10
export const GRAND_BONUS = 20; // a 4+ tile word (8+ letters) earns +20
// Star thresholds for the end-of-game rating (greedy-bot games score
// a median of ~52 and a 90th percentile of ~92, so a human who chains
// well can reach three stars, and most finished games earn at least one).
export const STAR_1 = 40;
export const STAR_2 = 70;
export const STAR_3 = 110;

export function starCount(score) {
  return score >= STAR_3 ? 3 : score >= STAR_2 ? 2 : score >= STAR_1 ? 1 : 0;
}

export function starTitle(stars) {
  return ["Keep chaining!", "Word Finder", "Chain Builder", "SYLLINK Master"][stars];
}

// A fresh game. seed drives the bag shuffle; omit it for a random game.
export function newGame(seed = randomSeed()) {
  const rng = makeRng(seed);
  const state = {
    seed,
    rng,
    bag: shuffle(buildBag(), rng),
    hand: [],
    played: [], // { word, tiles, points, base, mult, chained }
    chainLength: 0,
    linkTile: null, // the last tile of the last word played
    score: 0,
    redrawsLeft: REDRAWS_PER_GAME,
    hintsUsed: 0,
    bestWord: null, // { word, points } — the highest-scoring single word
    phase: "playing", // "playing" | "over"
    message: { text: "Spell a word from your tiles.", kind: "info" },
    best: 0,
  };
  drawUp(state);
  // A game must open with a move: reshuffle the opening hand until at
  // least one word is spellable (a dead opening hand is no fun).
  for (let tries = 0; tries < 25 && playableWords(state).length === 0; tries++) {
    state.bag.push(...state.hand);
    state.bag = shuffle(state.bag, rng);
    state.hand = [];
    drawUp(state);
  }
  return state;
}

// Refill the hand to HAND_SIZE from the bag (reshuffle a fresh bag
// when it runs out, so a game can never stall on an empty bag).
export function drawUp(state) {
  while (state.hand.length < HAND_SIZE) {
    if (state.bag.length === 0) state.bag = shuffle(buildBag(), state.rng);
    state.hand.push(state.bag.pop());
  }
}

// Base points for a word's tiles, before the chain multiplier:
// a 3-tile word earns the splice bonus, a 4+ tile word the grand one.
export function basePoints(tiles) {
  return tiles.reduce((s, t) => s + tilePoints(t), 0) +
    (tiles.length >= 4 ? GRAND_BONUS : tiles.length >= 3 ? SPLICE_BONUS : 0);
}

// Every word the hand can spell right now, chained ones first.
export function playableWords(state) {
  const out = [];
  for (const [word, tiles] of WORDS) {
    const chained = state.linkTile !== null && tiles[0] === state.linkTile;
    const need = chained ? tiles.slice(1) : tiles;
    const hand = [...state.hand];
    let ok = true;
    for (const t of need) {
      const i = hand.indexOf(t);
      if (i < 0) { ok = false; break; }
      hand.splice(i, 1);
    }
    if (ok) out.push({ word, tiles, chained, points: basePoints(tiles) });
  }
  return out.sort((a, b) =>
    (b.chained - a.chained) || (b.tiles.length - a.tiles.length) || (b.points - a.points));
}

// Play `word` from the current hand. Returns { ok, ... } and updates
// the state: score, chain, link tile, hand refill, game-over check.
export function playWord(state, word) {
  if (state.phase !== "playing") return { ok: false, reason: "The game is over." };
  const tiles = lookupWord(word);
  if (!tiles) return { ok: false, reason: `"${word.toUpperCase()}" is not in the word list.` };
  const chained = state.linkTile !== null && tiles[0] === state.linkTile;
  const need = chained ? tiles.slice(1) : tiles;
  const hand = [...state.hand];
  for (const t of need) {
    const i = hand.indexOf(t);
    if (i < 0) return { ok: false, reason: "You do not hold those tiles." };
    hand.splice(i, 1);
  }
  const mult = chained ? state.chainLength + 1 : 1;
  const base = basePoints(tiles);
  const points = base * mult;
  state.hand = hand;
  state.played.push({ word, tiles, points, base, mult, chained });
  state.score += points;
  if (!state.bestWord || points > state.bestWord.points) {
    state.bestWord = { word, points };
  }
  state.chainLength = chained ? state.chainLength + 1 : 1;
  state.linkTile = tiles[tiles.length - 1];
  drawUp(state);
  if (state.played.length >= WORDS_PER_GAME) {
    state.phase = "over";
    state.message = { text: `Game over — ${state.score} points!`, kind: "win" };
  } else if (chained) {
    state.message = {
      text: `CHAIN x${mult}! ${word.toUpperCase()} scores ${points}.`,
      kind: "chain",
    };
  } else {
    state.message = {
      text: `${word.toUpperCase()} scores ${points}. Chain the next word from ${state.linkTile.toUpperCase()} to multiply!`,
      kind: "info",
    };
  }
  return { ok: true, points, mult, chained, tiles };
}

// Swap the whole hand for fresh tiles. One free redraw per game —
// and a rescue redraw whenever the hand is dead (no word spellable),
// even with none left, so a game can never stall with no move.
export function redrawHand(state) {
  if (state.phase !== "playing") return { ok: false, reason: "The game is over." };
  if (state.redrawsLeft <= 0) {
    if (playableWords(state).length > 0) return { ok: false, reason: "No redraws left." };
    state.bag.push(...state.hand);
    state.bag = shuffle(state.bag, state.rng);
    state.hand = [];
    drawUp(state);
    state.message = { text: "No word possible — fresh tiles, on the house. Your chain is safe.", kind: "info" };
    return { ok: true, rescued: true };
  }
  state.redrawsLeft -= 1;
  state.bag.push(...state.hand);
  state.bag = shuffle(state.bag, state.rng);
  state.hand = [];
  drawUp(state);
  state.message = { text: "Fresh tiles! Your chain is safe.", kind: "info" };
  return { ok: true };
}

// A hint: the best word the hand can spell right now (a chained one
// when there is one). Does not change the state except the counter.
export function hint(state) {
  const found = findPlay(state.linkTile, state.hand);
  state.hintsUsed += 1;
  return found;
}

// The longest chain reached in this game.
export function longestChain(state) {
  let best = 0, run = 0, prev = null;
  for (const p of state.played) {
    run = p.chained && prev !== null ? run + 1 : 1;
    best = Math.max(best, run);
    prev = p;
  }
  return best;
}

// Deterministic demo states live in demo.js (the screenshots' states).

