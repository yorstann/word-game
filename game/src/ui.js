// ui.js — SYLLINK's screen: board, tiles, chain strip and overlays.
// Owns the DOM only; every rule lives in game.js, every word in words.js.
import { WORDS, lookupWord, tilePoints } from "./words.js";
import {
  HAND_SIZE,
  WORDS_PER_GAME,
  basePoints,
  demoState,
  hint,
  longestChain,
  newGame,
  playableWords,
  playWord,
  redrawHand,
} from "./game.js";
import {
  isMuted,
  playChain,
  playError,
  playTick,
  playWin,
  playWord as playWordSound,
  setMuted,
} from "./sound.js";

const BEST_KEY = "syllink-best";

function loadBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY) || 0) || 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // private mode: best score just does not persist
  }
}

// ---- App ------------------------------------------------------------
export function startApp() {
  const params = new URLSearchParams(location.search);
  const shot = params.get("shot");
  const seed = Number(params.get("seed") || 1);
  const root = document.getElementById("app");
  const app = {
    root,
    shot,
    state: shot ? demoState(shot, seed) : newGame(),
    best: loadBest(),
    selected: [], // indices into state.hand, in tray order
    hintFlash: [], // hand indices to flash after a hint
    showHelp: shot === "start",
    muted: isMuted(),
  };
  if (shot === "start") app.state.phase = "start";
  wireKeyboard(app);
  render(app);
  return app;
}

// ---- Actions --------------------------------------------------------
function trayWord(app) {
  return app.selected.map((i) => app.state.hand[i]).join("");
}

// The word the tray spells: the link tile plus the clicked tiles when
// that makes a word (a chained word — click only its remaining tiles),
// otherwise the clicked tiles on their own (a fresh word). A chained
// word wins when both readings are words: it scores more.
function effectiveWord(app) {
  const tray = trayWord(app);
  const link = app.state.linkTile;
  if (link && tray) {
    const chained = lookupWord(link + tray);
    if (chained) return { word: link + tray, tiles: chained, chained: true };
  }
  if (tray) {
    const fresh = lookupWord(tray);
    if (fresh) return { word: tray, tiles: fresh, chained: false };
  }
  return null;
}

function trayTiles(app) {
  return app.selected.map((i) => app.state.hand[i]);
}

function tryPlay(app) {
  const eff = effectiveWord(app);
  if (!eff) {
    const word = trayWord(app);
    if (!word) return;
    app.state.message = { text: `"${word.toUpperCase()}" is not a word. Try another combination.`, kind: "error" };
    playError();
    render(app);
    return;
  }
  const res = playWord(app.state, eff.word);
  if (!res.ok) {
    app.state.message = { text: res.reason, kind: "error" };
    playError();
    render(app);
    return;
  }
  app.selected = [];
  app.hintFlash = [];
  if (res.chained) playChain(res.mult);
  else playWordSound();
  if (app.state.phase === "over") {
    if (app.state.score > app.best) {
      app.best = app.state.score;
      saveBest(app.best);
    }
    playWin();
  }
  render(app);
}

function doHint(app) {
  const found = hint(app.state);
  if (!found) {
    app.state.message = { text: "No word can be spelled from this hand. Redraw!", kind: "error" };
    playError();
  } else {
    const need = found.chained ? found.tiles.slice(1) : found.tiles;
    const hand = [...app.state.hand];
    app.hintFlash = [];
    for (const t of need) {
      const i = hand.indexOf(t);
      if (i >= 0) {
        app.hintFlash.push(i);
        hand[i] = null;
      }
    }
    app.state.message = {
      text: found.chained
        ? `Hint: ${found.word.toUpperCase()} chains from ${String(app.state.linkTile).toUpperCase()} for ${found.points * (app.state.chainLength + 1)} points!`
        : `Hint: ${found.word.toUpperCase()} scores ${found.points} points.`,
      kind: "hint",
    };
    playTick();
  }
  render(app);
}

function doRedraw(app) {
  const res = redrawHand(app.state);
  if (!res.ok) {
    app.state.message = { text: res.reason, kind: "error" };
    playError();
  } else {
    app.selected = [];
    app.hintFlash = [];
    playTick();
  }
  render(app);
}

function newRound(app) {
  app.state = newGame();
  app.selected = [];
  app.hintFlash = [];
  app.showHelp = false;
  render(app);
}

function wireKeyboard(app) {
  document.addEventListener("keydown", (ev) => {
    if (app.showHelp && ev.key === "Escape") {
      app.showHelp = false;
      render(app);
      return;
    }
    if (app.state.phase !== "playing" || app.showHelp) return;
    if (ev.key >= "1" && ev.key <= String(HAND_SIZE)) {
      const i = Number(ev.key) - 1;
      toggleTile(app, i);
    } else if (ev.key === "Enter") {
      tryPlay(app);
    } else if (ev.key === "Backspace") {
      app.selected = app.selected.slice(0, -1);
      render(app);
    } else if (ev.key === "h" || ev.key === "H") {
      doHint(app);
    } else if (ev.key === "r" || ev.key === "R") {
      doRedraw(app);
    }
  });
}

function toggleTile(app, i) {
  const pos = app.selected.indexOf(i);
  if (pos >= 0) app.selected.splice(pos, 1);
  else {
    app.selected.push(i);
    playTick();
  }
  render(app);
}

// ---- Render ---------------------------------------------------------
function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

function render(app) {
  const st = app.state;
  const word = trayWord(app);
  const eff = effectiveWord(app);
  const chained = eff ? eff.chained : false;
  const mult = chained ? st.chainLength + 1 : 1;
  const preview = eff ? basePoints(eff.tiles) * mult : 0;

  const chainCards = st.played.map((p, idx) => {
    const prev = idx > 0 ? st.played[idx - 1] : null;
    const linked = prev && p.chained;
    return `<div class="chain-word${p.chained ? " chained" : ""}">
      <span class="chain-num">${idx + 1}</span>
      <span class="chain-tiles">${p.tiles.map((t, ti) => `<span class="mini-tile${(ti === 0 && p.chained) || (ti === p.tiles.length - 1) ? " link" : ""}">${esc(t)}</span>`).join("")}</span>
      <span class="chain-word-text">${esc(p.word)}</span>
      <span class="chain-pts">+${p.points}${p.mult > 1 ? ` x${p.mult}` : ""}</span>
      ${linked ? `<span class="chain-join" title="chained">&#8592; linked</span>` : ""}
    </div>`;
  }).join("");

  const handTiles = st.hand.map((t, i) => {
    const sel = app.selected.indexOf(i);
    const flash = app.hintFlash.includes(i);
    return `<button class="tile${sel >= 0 ? " selected" : ""}${flash ? " hint-flash" : ""}" data-i="${i}" ${st.phase !== "playing" ? "disabled" : ""}>
      <span class="tile-key">${i + 1}</span><span class="tile-text">${esc(t)}</span>
    </button>`;
  }).join("");

  // The link chip at the front of the tray: amber while the clicked
  // tiles complete a chained word with it, dimmed otherwise.
  const trayTilesHtml = (st.linkTile
    ? `<span class="tile tray-link${eff && eff.chained ? "" : " off"}" title="${eff && eff.chained ? `Chains into ${esc(eff.word.toUpperCase())}!` : `Start your word with ${esc(st.linkTile)} to chain and multiply.`}">${esc(st.linkTile)}</span>`
    : "")
    + (app.selected.length
      ? app.selected.map((i) => `<span class="tile tray-tile" data-i="${i}">${esc(st.hand[i])}</span>`).join("")
      : `<span class="tray-empty">Click tiles (or press 1–${HAND_SIZE}) to spell a word${st.linkTile ? ` — or just the rest of a word starting with ${esc(st.linkTile)}` : ""}</span>`);

  const playable = st.phase === "playing" ? playableWords(st).length : 0;
  const wordsLeft = WORDS_PER_GAME - st.played.length;

  app.root.innerHTML = `
  <header class="topbar">
    <div class="brand">
      <div class="logo">SYLLINK</div>
      <div class="tagline">Chain words. Multiply points.</div>
    </div>
    <div class="scores">
      <div class="score-box"><span class="score-label">Score</span><span class="score-value">${st.score}</span></div>
      <div class="score-box"><span class="score-label">Best</span><span class="score-value">${app.best}</span></div>
      <div class="score-box"><span class="score-label">Words</span><span class="score-value">${st.played.length}/${WORDS_PER_GAME}</span></div>
      <div class="score-box chain-box"><span class="score-label">Chain</span><span class="score-value">${st.chainLength > 0 ? "x" + Math.max(1, st.chainLength) : "—"}</span></div>
    </div>
  </header>

  <section class="linkbar">
    ${st.linkTile
      ? `<span>Next link tile: <strong class="link-tile">${esc(st.linkTile)}</strong> — start your word with it to multiply x${st.chainLength + 1}</span>`
      : `<span>No link yet — any word starts your chain.</span>`}
    <span class="linkbar-right">${st.phase === "playing" ? `${playable} word${playable === 1 ? "" : "s"} playable from this hand` : ""}</span>
  </section>

  <section class="chain-strip" aria-label="Words played">
    ${chainCards || `<div class="chain-empty">Your chain will grow here — each word links to the next.</div>`}
  </section>

  <main class="board">
    <div class="tray-row">
      <div class="tray" aria-label="Word you are spelling">${trayTilesHtml}</div>
      <div class="tray-side">
        <div class="preview">${eff
          ? `${chained ? `CHAIN x${mult} — ${esc(eff.word.toUpperCase())} ` : `${esc(eff.word.toUpperCase())} `}+${preview} points`
          : word ? "Not a word" : `${wordsLeft} word${wordsLeft === 1 ? "" : "s"} left`}</div>
        <div class="tray-actions">
          <button id="playBtn" class="btn primary" ${eff ? "" : "disabled"}>Play word</button>
          <button id="clearBtn" class="btn" ${app.selected.length ? "" : "disabled"}>Clear</button>
        </div>
      </div>
    </div>
    <div class="message ${st.message.kind}">${esc(st.message.text)}</div>
    <div class="hand" aria-label="Your tiles">${handTiles}</div>
    <div class="controls">
      <button id="hintBtn" class="btn">Hint</button>
      <button id="redrawBtn" class="btn" ${st.redrawsLeft > 0 && st.phase === "playing" ? "" : "disabled"}>Redraw (${st.redrawsLeft} left)</button>
      <button id="helpBtn" class="btn">How to play</button>
      <button id="soundBtn" class="btn">${app.muted ? "Sound: off" : "Sound: on"}</button>
      <button id="newBtn" class="btn">New game</button>
    </div>
    <div class="keys">Keys: 1–${HAND_SIZE} pick a tile · Enter play · Backspace undo · H hint · R redraw</div>
  </main>

  <footer class="foot">447 words · 72 syllable tiles · every word you play can chain the next one — the longer the chain, the bigger the multiplier.</footer>

  ${app.showHelp ? helpOverlay() : ""}
  ${st.phase === "over" ? endOverlay(app) : ""}
  `;

  // Wire the buttons (fresh nodes after every render).
  app.root.querySelectorAll(".hand .tile").forEach((btn) => {
    btn.addEventListener("click", () => toggleTile(app, Number(btn.dataset.i)));
  });
  app.root.querySelectorAll(".tray-tile").forEach((el) => {
    el.addEventListener("click", () => toggleTile(app, Number(el.dataset.i)));
  });
  const playBtn = app.root.querySelector("#playBtn");
  if (playBtn) playBtn.addEventListener("click", () => tryPlay(app));
  const clearBtn = app.root.querySelector("#clearBtn");
  if (clearBtn) clearBtn.addEventListener("click", () => { app.selected = []; render(app); });
  const hintBtn = app.root.querySelector("#hintBtn");
  if (hintBtn) hintBtn.addEventListener("click", () => doHint(app));
  const redrawBtn = app.root.querySelector("#redrawBtn");
  if (redrawBtn) redrawBtn.addEventListener("click", () => doRedraw(app));
  const helpBtn = app.root.querySelector("#helpBtn");
  if (helpBtn) helpBtn.addEventListener("click", () => { app.showHelp = true; render(app); });
  const soundBtn = app.root.querySelector("#soundBtn");
  if (soundBtn) soundBtn.addEventListener("click", () => { app.muted = !app.muted; setMuted(app.muted); render(app); });
  const newBtn = app.root.querySelector("#newBtn");
  if (newBtn) newBtn.addEventListener("click", () => newRound(app));
  const closeHelp = app.root.querySelector("#closeHelp");
  if (closeHelp) closeHelp.addEventListener("click", () => { app.showHelp = false; render(app); });
  const againBtn = app.root.querySelector("#againBtn");
  if (againBtn) againBtn.addEventListener("click", () => newRound(app));
}

function helpOverlay() {
  return `<div class="overlay" role="dialog" aria-label="How to play">
    <div class="panel">
      <h2>How to play SYLLINK</h2>
      <p class="lede">Words are built from <strong>syllable tiles</strong> — every tile is one spoken chunk, like <b>CO</b>, <b>BA</b> or <b>TER</b>. Click tiles to spell a word, then play it.</p>
      <ol class="rules">
        <li><strong>Spell any word</strong> from your 8 tiles. Every word scores its tiles' points.</li>
        <li><strong>Chain it:</strong> if your word <em>starts</em> with the last tile of the previous word, it extends the chain — and its points are <strong>multiplied by the chain length</strong> (x2, x3, x4...). The link tile is already waiting at the front of your tray, so click just the remaining tiles (for example, with link <strong>NE</strong>, click <strong>ON</strong> to play <strong>NEON</strong>).</li>
        <li><strong>Splice bonus:</strong> a 3-tile word (6 letters, like BA-NA-NA) earns +10.</li>
        <li><strong>8 words per game.</strong> Long chains win: a word chained at x5 is worth five times its tiles.</li>
        <li><strong>Stuck?</strong> Hint shows a word your hand can spell. Redraw swaps your whole hand once per game — your chain survives.</li>
      </ol>
      <p class="example">Example chain: <b>CO-CO</b> → <b>CO-NE</b> → <b>NE-ON</b> — each word starts with the tile the last one ended on.</p>
      <p class="controls-note">Controls: click tiles or press 1–8 · Enter plays · Backspace undoes · H hint · R redraw.</p>
      <button id="closeHelp" class="btn primary big">Start playing</button>
    </div>
  </div>`;
}

function endOverlay(app) {
  const st = app.state;
  const longest = longestChain(st);
  const isBest = st.score >= app.best && st.score > 0;
  return `<div class="overlay" role="dialog" aria-label="Game over">
    <div class="panel">
      <h2>Game over!</h2>
      <div class="final-score">${st.score}<span> points</span></div>
      ${isBest ? `<p class="new-best">New best score!</p>` : `<p class="muted">Best: ${app.best} points</p>`}
      <ul class="stats">
        <li>Words played: <strong>${st.played.length} / ${WORDS_PER_GAME}</strong></li>
        <li>Longest chain: <strong>x${longest}</strong></li>
        <li>Chained words: <strong>${st.played.filter((p) => p.chained).length}</strong></li>
        <li>Hints used: <strong>${st.hintsUsed}</strong></li>
      </ul>
      <p class="muted">Tip: keep the chain alive — a x5 word is worth five times its tiles.</p>
      <button id="againBtn" class="btn primary big">Play again</button>
    </div>
  </div>`;
}
