// Stockfish 19 (lite, single-threaded WebAssembly build by Nathan Rugg, GPL-3.0), run in a Web Worker.
// It only downloads (~1.9 MB) the first time a review is played. Source: https://github.com/nmrugg/stockfish.js
import { legalMoves, fen, uci } from "./engine.js";

let worker = null, ready = null, queue = Promise.resolve();

export function loadStockfish() {
  if (ready) return ready;
  ready = new Promise((resolve, reject) => {
    try {
      worker = new Worker(new URL("./stockfish/stockfish-19-lite-single.js", import.meta.url));
    } catch (e) { reject(e); return; }
    const t = setTimeout(() => reject(new Error("Stockfish took too long to load")), 20000);
    worker.onerror = (e) => { clearTimeout(t); reject(e); };
    worker.onmessage = (e) => {
      if (String(e.data).startsWith("readyok")) { clearTimeout(t); resolve(); }
    };
    worker.postMessage("uci");
    worker.postMessage("isready");
  });
  ready.catch(() => {});
  return ready;
}

// Score up to `multipv` moves of a position. Returns Map(uciMove → centipawns for the side to move).
function analyse(fenStr, multipv, depth = 10, movetime = 700) {
  const job = queue.then(() => new Promise((resolve) => {
    const scores = new Map();
    const guard = setTimeout(() => worker.postMessage("stop"), movetime + 4000);
    worker.onmessage = (e) => {
      const l = String(e.data);
      if (l.startsWith("info") && l.includes(" pv ") && !/bound/.test(l)) {
        const cp = l.match(/ score cp (-?\d+)/), mate = l.match(/ score mate (-?\d+)/);
        const mv = l.match(/ pv (\S+)/)[1];
        const n = mate ? Number(mate[1]) : 0;
        scores.set(mv, cp ? Number(cp[1]) : n > 0 ? 100000 - 100 * n : -100000 - 100 * n);
      } else if (l.startsWith("bestmove")) {
        clearTimeout(guard);
        resolve(scores);
      }
    };
    worker.postMessage(`setoption name MultiPV value ${multipv}`);
    worker.postMessage(`position fen ${fenStr}`);
    worker.postMessage(`go depth ${depth} movetime ${movetime}`);
  }));
  queue = job.catch(() => {});
  return job;
}

// Scorer for the board's simulator: every legal move with a Stockfish score.
export async function stockfishScorer(pos, white) {
  await loadStockfish();
  const legal = legalMoves(pos, white);
  if (!legal.length) return [];
  const scores = await analyse(fen(pos, white), Math.min(legal.length, 60));
  if (!scores.size) return null;
  const worst = Math.min(...scores.values());
  return legal.map((m) => ({ ...m, score: scores.get(uci(m)) ?? worst - 150 }));
}
