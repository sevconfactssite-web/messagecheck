// A tiny chess engine, just strong enough to play a move that *matches a badge*:
// Best plays the top move, Blunder hangs material, Brilliant looks for a sacrifice, and so on.
// Board: 64 squares, index 0 = a8, 63 = h1. White pieces are uppercase. No castling or en passant
// (every move it plays is still legal; it just never chooses those two).

const VAL = { p: 100, n: 300, b: 315, r: 500, q: 900, k: 20000 };
const KNIGHT = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const KING = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const ROOK = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const BISHOP = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

export const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR";
export function startPos() {
  const pos = [];
  for (const row of START.split("/")) for (const c of row) {
    if (/\d/.test(c)) for (let k = 0; k < Number(c); k++) pos.push(null);
    else pos.push(c);
  }
  return pos;
}

const isWhite = (c) => c === c.toUpperCase();
const own = (c, white) => c && isWhite(c) === white;

export function pseudoMoves(pos, white) {
  const out = [];
  for (let s = 0; s < 64; s++) {
    const c = pos[s];
    if (!own(c, white)) continue;
    const r = s >> 3, f = s & 7, t = c.toLowerCase();
    const add = (to) => {
      const promo = t === "p" && (to >> 3 === 0 || to >> 3 === 7) ? (white ? "Q" : "q") : null;
      out.push({ from: s, to, promo, cap: pos[to] });
    };
    const at = (rr, ff) => (rr >= 0 && rr < 8 && ff >= 0 && ff < 8 ? rr * 8 + ff : -1);
    if (t === "p") {
      const d = white ? -1 : 1, one = at(r + d, f);
      if (one >= 0 && !pos[one]) {
        add(one);
        const two = at(r + 2 * d, f);
        if ((white ? r === 6 : r === 1) && !pos[two]) add(two);
      }
      for (const df of [-1, 1]) {
        const x = at(r + d, f + df);
        if (x >= 0 && pos[x] && !own(pos[x], white)) add(x);
      }
    } else if (t === "n" || t === "k") {
      for (const [dr, df] of t === "n" ? KNIGHT : KING) {
        const x = at(r + dr, f + df);
        if (x >= 0 && !own(pos[x], white)) add(x);
      }
    } else {
      const dirs = t === "r" ? ROOK : t === "b" ? BISHOP : ROOK.concat(BISHOP);
      for (const [dr, df] of dirs) {
        for (let k = 1; k < 8; k++) {
          const x = at(r + dr * k, f + df * k);
          if (x < 0 || own(pos[x], white)) break;
          add(x);
          if (pos[x]) break;
        }
      }
    }
  }
  return out;
}

export function make(pos, m) {
  const p = pos.slice();
  p[m.to] = m.promo ?? p[m.from];
  p[m.from] = null;
  return p;
}

export function attacked(pos, sq, byWhite) {
  return pseudoMoves(pos, byWhite).some((m) => m.to === sq);
}
export function inCheck(pos, white) {
  const k = pos.indexOf(white ? "K" : "k");
  return k < 0 || attacked(pos, k, !white);
}
export function legalMoves(pos, white) {
  return pseudoMoves(pos, white).filter((m) => !inCheck(make(pos, m), white));
}

// Material plus a little bonus for central, advanced pieces. Positive = good for white.
function evaluate(pos) {
  let v = 0;
  for (let s = 0; s < 64; s++) {
    const c = pos[s];
    if (!c) continue;
    const t = c.toLowerCase(), w = isWhite(c);
    const r = s >> 3, f = s & 7;
    let x = VAL[t];
    const centre = 3.5 - Math.max(Math.abs(r - 3.5), Math.abs(f - 3.5));
    const home = w ? 7 : 0, adv = w ? 6 - r : r - 1; // pawn steps forward
    if (t === "n" || t === "b") x += centre * 8 - (r === home ? 18 : 0);   // develop your pieces
    if (t === "p") x += f >= 2 && f <= 5 ? adv * 9 : (adv > 0 ? -6 : 0) + adv * 2; // centre pawns forward, wing pawns stay
    if (t === "k") x += r === home && (f <= 2 || f >= 5) ? 10 : (r === home ? 0 : -45); // king stays home
    if (t === "q") x += r === home ? 0 : -6;                              // no early queen walks
    v += w ? x : -x;
  }
  return v;
}

// Score every legal move by looking one reply ahead (the opponent's best answer).
export function scoreMoves(pos, white) {
  const sign = white ? 1 : -1;
  return legalMoves(pos, white).map((m) => {
    const p2 = make(pos, m);
    const replies = pseudoMoves(p2, !white);
    let worst = Infinity;
    for (const r of replies) worst = Math.min(worst, sign * evaluate(make(p2, r)));
    if (!replies.length) worst = sign * evaluate(p2);
    // Checkmate / stalemate after our move?
    if (!legalMoves(p2, !white).length) worst = inCheck(p2, !white) ? 100000 : 0;
    return { ...m, score: worst };
  });
}

const OPENINGS_W = ["e2e4", "d2d4", "g1f3", "c2c4", "b1c3", "f1c4", "f1b5", "c1f4", "f1e2"];
const OPENINGS_B = ["e7e5", "d7d5", "g8f6", "c7c5", "b8c6", "e7e6", "c7c6", "f8c5", "f8e7"];
const name = (s) => "abcdefgh"[s & 7] + (8 - (s >> 3));

// Choose a move whose quality fits the badge. `rand` is a 0..1 random function.
export function pickMove(pos, white, badge, rand, ply) {
  return chooseMove(scoreMoves(pos, white), pos, white, badge, rand, ply);
}

// Is this move a sacrifice? A piece (not a pawn) lands where it can be taken, and it isn't
// simply a fair or winning trade.
function isSacrifice(pos, m, white) {
  const piece = pos[m.from].toLowerCase();
  if (piece === "p" || piece === "k") return false;
  if (m.cap && VAL[m.cap.toLowerCase()] >= VAL[piece] - 60) return false; // an even trade is no sacrifice
  const after = make(pos, m);
  if (!attacked(after, m.to, !white)) return false;
  // Defended by a cheaper piece's worth? Still a sacrifice if the attacker is worth less than us.
  return pseudoMoves(after, !white).some((r) => r.to === m.to && VAL[after[r.from].toLowerCase()] < VAL[piece])
    || !attacked(after, m.to, white);
}

// `moves` = legal moves with a `score` (centipawns, from the mover's side). Picks one that fits the badge.
export function chooseMove(moves, pos, white, badge, rand, ply) {
  if (!moves.length) return null;
  const best = Math.max(...moves.map((m) => m.score));
  for (const m of moves) m.loss = best - m.score;
  const any = (list) => list[Math.floor(rand() * list.length)];
  const within = (lo, hi) => moves.filter((m) => m.loss >= lo && m.loss <= hi);
  const closest = (target) => moves.slice().sort((a, b) => Math.abs(a.loss - target) - Math.abs(b.loss - target))[0];
  const range = (lo, hi) => { const l = within(lo, hi); return l.length ? any(l) : closest((lo + hi) / 2); };
  const top = () => any(within(0, 8));

  switch (badge) {
    case "brilliant": {
      // A real sacrifice that the engine still rates (nearly) best, in a position that isn't lost.
      const sac = moves.filter((m) => m.loss <= 40 && m.score > -150 && isSacrifice(pos, m, white));
      if (sac.length) return { ...any(sac), brilliantSac: true };
      return top();
    }
    case "great": case "best": return top();
    case "forced": {
      // Prefer a position where it truly is the only good move; otherwise the top move.
      const good = moves.filter((m) => m.loss <= 60);
      return good.length === 1 ? good[0] : top();
    }
    case "book": {
      const book = moves.filter((m) => (white ? OPENINGS_W : OPENINGS_B).includes(name(m.from) + name(m.to)));
      return ply < 12 && book.length ? any(book) : range(0, 40);
    }
    case "good": return range(0, 30);
    case "inaccuracy": return range(50, 180);
    case "mistake": return range(190, 450);
    case "blunder": { const l = within(450, 1e9); return l.length ? any(l) : closest(1e9); }
    case "miss": {
      const bestMove = moves.find((m) => m.loss === 0);
      if (bestMove?.cap) { const quiet = moves.filter((m) => !m.cap && m.loss >= 80); if (quiet.length) return any(quiet); }
      return range(80, 300);
    }
    case "unclear": {
      // A speculative sacrifice: gives up material, and the engine isn't sure it works (it might not).
      const spec = moves.filter((m) => m.loss > 40 && m.loss <= 300 && isSacrifice(pos, m, white));
      if (spec.length) return { ...any(spec), brilliantSac: true };
      return range(60, 250);
    }
    case "tricky": {
      const checks = moves.filter((m) => m.loss <= 200 && inCheck(make(pos, m), !white));
      if (checks.length) return any(checks);
      const baits = moves.filter((m) => m.loss <= 200 && isSacrifice(pos, m, white));
      return baits.length ? any(baits) : range(0, 60);
    }
    default: return range(0, 45);
  }
}

// An obviously illegal move, for the "Illegal Move" badge: e.g. a rook sliding diagonally.
export function illegalMove(pos, white, rand) {
  const legalTargets = new Map();
  for (const m of legalMoves(pos, white)) {
    if (!legalTargets.has(m.from)) legalTargets.set(m.from, new Set());
    legalTargets.get(m.from).add(m.to);
  }
  const pieces = [];
  for (let s = 0; s < 64; s++) if (own(pos[s], white) && pos[s].toLowerCase() !== "k") pieces.push(s);
  for (let tries = 0; tries < 200 && pieces.length; tries++) {
    const from = pieces[Math.floor(rand() * pieces.length)];
    const to = Math.floor(rand() * 64);
    const dist = Math.max(Math.abs((from >> 3) - (to >> 3)), Math.abs((from & 7) - (to & 7)));
    if (!pos[to] && dist >= 2 && !legalTargets.get(from)?.has(to)) return { from, to };
  }
  return null;
}

// Small seeded random generator, so the same review always plays the same game.
export function seeded(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function fen(pos, white) {
  const rows = [];
  for (let r = 0; r < 8; r++) {
    let row = "", empty = 0;
    for (let f = 0; f < 8; f++) {
      const c = pos[r * 8 + f];
      if (!c) { empty++; continue; }
      if (empty) { row += empty; empty = 0; }
      row += c;
    }
    rows.push(row + (empty || ""));
  }
  return `${rows.join("/")} ${white ? "w" : "b"} - - 0 1`;
}
export const uci = (m) => name(m.from) + name(m.to) + (m.promo ? "q" : "");

// Turn a reviewed chat into a game. Each message is one move by its speaker's colour
// (side A = white). If the same side "moves" twice, the other side gets a quick normal move in between.
// `scorer(pos, white)` returns (a promise of) legal moves with scores: Stockfish, or the mini engine.
// Frames are worked out one at a time, in order, so long chats don't freeze the page.
export function simulator(badges, isWhiteMove, scorer = scoreMoves) {
  const rand = seeded(badges.join(",") + isWhiteMove.join(""));
  let pos = startPos(), turn = true, ply = 0;
  const frames = [];
  let chain = Promise.resolve();

  async function step(i) {
    const white = isWhiteMove[i];
    const pre = [];
    let newGame = false;
    const ensureMoves = () => {
      if (!legalMoves(pos, turn).length) { pos = startPos(); turn = true; ply = 0; newGame = true; }
    };
    const filler = () => {
      const f = pickMove(pos, turn, "good", rand, ply);
      const before = pos;
      pos = make(pos, f); ply++; turn = !turn;
      pre.push({ before, from: f.from, to: f.to, pos });
      ensureMoves();
    };
    ensureMoves();
    if (turn !== white) filler();
    if (turn !== white) filler(); // a fresh game always starts with white
    const before = pos;
    if (badges[i] === "illegal") {
      const m = illegalMove(pos, turn, rand);
      return { before, pos, from: m?.from ?? -1, to: m?.to ?? -1, illegal: true, white: turn, pre, newGame };
    }
    let scored;
    try { scored = await scorer(pos, turn); } catch { scored = null; }
    if (!scored?.length) scored = scoreMoves(pos, turn);
    const m = chooseMove(scored, pos, turn, badges[i] ?? "good", rand, ply);
    pos = make(pos, m); ply++; turn = !turn;
    const mate = !legalMoves(pos, turn).length && inCheck(pos, turn);
    return { before, pos, from: m.from, to: m.to, white: !turn, pre, newGame, mate, cap: m.cap,
      piece: before[m.from], sac: !!m.brilliantSac, eval: m.score };
  }

  // Frames are computed strictly in order; get(i) queues everything up to i and waits for it.
  let requested = 0;
  const waits = [];
  function request(upTo) {
    while (requested <= upTo && requested < badges.length) {
      const k = requested++;
      chain = chain.then(() => step(k)).catch(() => null).then((f) => {
        frames[k] = f;
        for (let w = waits.length - 1; w >= 0; w--) if (waits[w].i <= k) { waits[w].resolve(frames[waits[w].i]); waits.splice(w, 1); }
      });
    }
  }
  return {
    length: badges.length,
    peek: (i) => frames[i],
    get(i) {
      request(i);
      return i in frames ? Promise.resolve(frames[i]) : new Promise((resolve) => waits.push({ i, resolve }));
    },
    prefetchAll() { request(badges.length - 1); },
  };
}

export const squareName = name;
