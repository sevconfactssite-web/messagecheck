// A decorative chessboard that "plays" the chat: every reviewed message is one move,
// and the move's square shows the message's badge. The moves come from two famous
// 1850s games (public domain), so the match always looks legal.
import { BADGES, badgeSVG } from "./badges.js";
import { simulator, squareName } from "./engine.js";
import { loadStockfish, stockfishScorer } from "./sf.js";

const GAMES = [
  // Morphy vs Duke of Brunswick & Count Isouard, Paris 1858 ("Opera Game")
  "e2e4 e7e5 g1f3 d7d6 d2d4 c8g4 d4e5 g4f3 d1f3 d6e5 f1c4 g8f6 f3b3 d8e7 b1c3 c7c6 c1g5 b7b5 c3b5 c6b5 " +
  "c4b5 b8d7 e1c1 a8d8 d1d7 d8d7 h1d1 e7e6 b5d7 f6d7 b3b8 d7b8 d1d8",
  // Anderssen vs Kieseritzky, London 1851 ("Immortal Game")
  "e2e4 e7e5 f2f4 e5f4 f1c4 d8h4 e1f1 b7b5 c4b5 g8f6 g1f3 h4h6 d2d3 f6h5 f3h4 h6g5 h4f5 c7c6 g2g4 h5f6 " +
  "h1g1 c6b5 h2h4 g5g6 h4h5 g6g5 d1f3 f6g8 c1f4 g5f6 b1c3 f8c5 c3d5 f6b2 f4d6 c5g1 e4e5 b2a1 f1e2 b8a6 " +
  "f5g7 e8d8 f3f6 g8f6 d6e7",
].map((g) => g.split(" "));

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR";
// Our own flat pieces, drawn on a 45×45 grid. "D" = detail lines, drawn in the opposite colour.
const BASE = `<rect x="10" y="35" width="25" height="5" rx="2"/>`;
const SHAPES = {
  p: `<rect x="12" y="34" width="21" height="5" rx="2"/>
      <path d="M16 35C16 28 19 25 20.5 21.5H24.5C26 25 29 28 29 35Z"/>
      <rect x="17.5" y="19.5" width="10" height="3" rx="1.5"/>
      <circle cx="22.5" cy="13.5" r="5.5"/>`,
  r: `${BASE}<path d="M14 35L15.5 18H29.5L31 35Z"/>
      <path d="M12 9H16.5V12.5H20.5V9H24.5V12.5H28.5V9H33V18H12Z"/>
      D<path d="M15.5 18H29.5M14.5 31H30.5"/>`,
  n: `${BASE}<path d="M14 35C14 28 18 25 21 22C18.5 22.5 15.5 24.5 13 23.5C10.5 22.5 10.5 19.5 12.5 17.5L19.5 11C20.5 9 21.5 7 24 6.5L25 9.5C31 10.5 34.5 16 34 24L33 35Z"/>
      D<circle cx="22" cy="14.5" r="1.3"/><path d="M14.5 31H32.5"/>`,
  b: `${BASE}<path d="M15 35C17 30 19 28.5 19 26.5H26C26 28.5 28 30 30 35Z"/>
      <rect x="16.5" y="23.5" width="12" height="3.2" rx="1.6"/>
      <path d="M22.5 8C17 12.5 15.5 18 17.5 23.5H27.5C29.5 18 28 12.5 22.5 8Z"/>
      <circle cx="22.5" cy="6.3" r="2.3"/>
      D<path d="M25 12.5L20.5 18"/>`,
  q: `${BASE}<path d="M13 35L11 14.5L16.5 25L18.5 11.5L22.5 24L26.5 11.5L28.5 25L34 14.5L32 35Z"/>
      <circle cx="11" cy="12.5" r="2.3"/><circle cx="18.5" cy="9.5" r="2.3"/>
      <circle cx="26.5" cy="9.5" r="2.3"/><circle cx="34" cy="12.5" r="2.3"/>
      D<path d="M13.5 30.5H31.5"/>`,
  k: `${BASE}<path d="M14 35C12 27 11 21.5 15 18.5C18 16.5 21 18 22.5 22C24 18 27 16.5 30 18.5C34 21.5 33 27 31 35Z"/>
      <path d="M22.5 6V17M19 9.5H26" fill="none" stroke-width="2.4"/>
      D<path d="M14.5 30.5H30.5"/>`,
};
function pieceSVG(c) {
  const white = c === c.toUpperCase();
  const [shape, detail = ""] = SHAPES[c.toLowerCase()].split("D");
  return `<svg class="pc ${white ? "w" : "b"}" viewBox="0 0 45 45" aria-hidden="true">
    <g fill="${white ? "#f6f4ee" : "#2a2d34"}" stroke="${white ? "#1f2126" : "#0d0e11"}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">${shape}</g>
    <g fill="${white ? "#1f2126" : "#c9ced8"}" stroke="${white ? "#1f2126" : "#c9ced8"}" stroke-width="1.3" stroke-linecap="round">${detail}</g>
  </svg>`;
}
const sq = (s) => (8 - Number(s[1])) * 8 + (s.charCodeAt(0) - 97);

function startPos() {
  const pos = [];
  for (const row of START.split("/")) for (const c of row) {
    if (/\d/.test(c)) for (let k = 0; k < Number(c); k++) pos.push(null);
    else pos.push(c);
  }
  return pos;
}

// Every ply of every game, back to back: the position after it, and where it went.
const PLIES = [];
for (const [g, moves] of GAMES.entries()) {
  let pos = startPos();
  moves.forEach((mv, n) => {
    const from = sq(mv.slice(0, 2)), to = sq(mv.slice(2, 4));
    pos = pos.slice();
    const piece = pos[from];
    pos[to] = piece; pos[from] = null;
    if (piece?.toLowerCase() === "k" && Math.abs(to - from) === 2) { // castling: move the rook too
      const [rf, rt] = to > from ? [to + 1, to - 1] : [to - 2, to + 1];
      pos[rt] = pos[rf]; pos[rf] = null;
    }
    PLIES.push({ pos, from, to, game: g, last: n === moves.length - 1 });
  });
}

let root, squares, caption, timer = null, onStep = null;
let sim = null, badges = [], at = -1, anim = 0, playing = 0, engineNote;

export function mountBoard(container, stepCallback) {
  onStep = stepCallback;
  root = container;
  root.innerHTML = "";
  const grid = document.createElement("div");
  grid.className = "board";
  squares = [];
  for (let k = 0; k < 64; k++) {
    const d = document.createElement("div");
    d.className = "sq " + ((Math.floor(k / 8) + k) % 2 ? "dark" : "light");
    grid.append(d); squares.push(d);
  }
  caption = document.createElement("div");
  caption.className = "board-cap";
  const nav = document.createElement("div");
  nav.className = "board-nav";
  const btn = (txt, label, fn) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = txt; b.title = label; b.setAttribute("aria-label", label);
    b.addEventListener("click", fn); nav.append(b);
  };
  btn("⏮", "First move", () => { stop(); goTo(0); });
  btn("◀", "Previous move", () => { stop(); goTo(Math.max(0, at - 1)); });
  btn("⏯", "Play / pause", () => (timer ? stop() : autoplay()));
  btn("▶", "Next move", () => { stop(); goTo(Math.min(badges.length - 1, at + 1), true); });
  btn("⏭", "Last move", () => { stop(); goTo(badges.length - 1); });
  engineNote = document.createElement("div");
  engineNote.className = "board-engine";
  engineNote.innerHTML = `Engine: <a href="https://stockfishchess.org" target="_blank" rel="noopener">Stockfish 19</a> lite
    (<a href="stockfish/COPYING.txt" target="_blank">GPL-3.0</a>,
    <a href="https://github.com/nmrugg/stockfish.js" target="_blank" rel="noopener">source</a>)`;
  root.append(grid, caption, nav, engineNote);
  idle();
}

// Draw a position. hl = {from, to, color, badge, illegal}
function paint(pos, hl = {}) {
  squares.forEach((d, k) => {
    d.innerHTML = "";
    d.style.removeProperty("--hl");
    d.classList.toggle("hl", k === hl.from || k === hl.to);
    if (pos[k]) d.insertAdjacentHTML("beforeend", pieceSVG(pos[k]));
  });
  if (hl.color) for (const k of [hl.from, hl.to]) if (k >= 0) squares[k].style.setProperty("--hl", hl.color);
  if (hl.badge && hl.to >= 0) squares[hl.to].insertAdjacentHTML("beforeend", `<span class="sqbadge">${badgeSVG(hl.badge, 20)}</span>`);
}

function slide(from, to, back = false) {
  const piece = squares[back ? from : to].querySelector(".pc");
  if (!piece?.animate) return;
  const w = squares[to].offsetWidth;
  const dx = ((from % 8) - (to % 8)) * w, dy = (Math.floor(from / 8) - Math.floor(to / 8)) * w;
  const frames = back
    ? [{ transform: "none" }, { transform: `translate(${-dx}px, ${-dy}px)`, offset: 0.45 }, { transform: `translate(${-dx}px, ${-dy}px)`, offset: 0.6 }, { transform: "none" }]
    : [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }];
  piece.animate(frames, { duration: back ? 900 : 260, easing: "ease-in-out" });
}

function showFrame(i, f, animate) {
  const b = BADGES[badges[i]];
  const hl = { from: f.from, to: f.to, color: b?.color, badge: badges[i] };
  if (f.illegal) {
    // Show the attempt: the piece slides somewhere it can't go, then snaps back.
    paint(f.before, hl);
    if (animate && f.from >= 0) slide(f.from, f.to, true);
    return;
  }
  paint(f.pos, hl);
  if (animate) slide(f.from, f.to);
}

async function goTo(i, animate = false) {
  if (!sim || i < 0) return;
  at = i;
  const token = ++anim;
  onStep?.(i);
  if (!sim.peek(i)) caption.textContent = `${i + 1}. Stockfish is thinking…`;
  const f = await sim.get(i);
  if (token !== anim || !f) return;
  // Quick in-between moves (when one person sends two messages in a row) play first.
  const pre = animate ? f.pre : [];
  for (const p of pre) {
    paint(p.pos, { from: p.from, to: p.to }); slide(p.from, p.to);
    await new Promise((r) => setTimeout(r, 300));
    if (token !== anim) return;
  }
  showFrame(i, f, animate);
  writeCaption(i, f);
}

const PIECE_NAME = { p: "Pawn", n: "Knight", b: "Bishop", r: "Rook", q: "Queen", k: "King" };
function writeCaption(i, f) {
  const b = BADGES[badges[i]];
  caption.innerHTML = "";
  const t = document.createElement("span");
  let what = "";
  if (f.from >= 0) {
    const piece = PIECE_NAME[(f.piece ?? f.before[f.from]).toLowerCase()];
    what = `${piece} ${squareName(f.from)} to ${squareName(f.to)}`;
    if (f.cap) what += `, takes ${PIECE_NAME[f.cap.toLowerCase()].toLowerCase()}`;
    if (f.sac) what += badges[i] === "unclear" ? " (sacrifice?!)" : " (sacrifice!)";
    if (f.mate) what += ". Checkmate!";
  }
  t.textContent = `${i + 1}. ${f.white ? "White" : "Black"}${what ? ": " + what : ""}${f.newGame ? " (new game)" : ""}`;
  caption.append(t);
  if (b) {
    const chip = document.createElement("span");
    chip.className = "board-chip";
    chip.style.background = b.color;
    chip.textContent = b.label;
    caption.append(chip);
  }
}

function stop() { clearInterval(timer); timer = null; playing++; }

async function autoplay() {
  stop();
  const me = playing;
  timer = -1; // "playing" for the ⏯ button
  if (at >= badges.length - 1) await goTo(0, true);
  while (me === playing && at < badges.length - 1) {
    await new Promise((r) => setTimeout(r, 1300));
    if (me !== playing) return;
    await goTo(at + 1, true);
  }
  if (me === playing) timer = null;
}

// Before a review: a slow demo of a famous game, no badges.
export function idle() {
  stop();
  sim = null; badges = []; anim++;
  root.classList.add("idle");
  caption.textContent = "Waiting for a chat. Paste one to start the match.";
  let k = -1;
  paint(startPos());
  timer = setInterval(() => {
    k = (k + 1) % PLIES.length;
    if (k > 0 && PLIES[k - 1].last) { paint(startPos()); k = -1; return; }
    const p = PLIES[k];
    paint(p.pos, { from: p.from, to: p.to });
    slide(p.from, p.to);
  }, 1600);
}

// After a review: play the chat as a real game. Each badge picks a move of matching quality.
// whiteSide[i] = true if message i was sent by side A (you, or the first player).
export function playReview(badgeKeys, whiteSide) {
  stop();
  root.classList.remove("idle");
  badges = badgeKeys.slice();
  sim = simulator(badges, whiteSide, stockfishScorer);
  engineNote.dataset.state = "loading";
  loadStockfish().then(() => (engineNote.dataset.state = "on"), () => (engineNote.dataset.state = "off"));
  sim.prefetchAll(); // work out the whole game in the background
  at = -1;
  autoplay();
}

export function showMove(i) { stop(); goTo(i, true); }
