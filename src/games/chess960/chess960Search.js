/*
 * Chess960 bot ka ASLI engine: alpha-beta search (negamax) + quiescence + piece-square eval.
 * Ye Web Worker (chess960.worker.js) ke andar chalta hai, taaki page freeze na ho.
 *
 * Purana bot sirf 1 chaal aage dekhta tha. Ye bot kai chaal aage sochta hai:
 *   - iterative deepening (pehle 1 chaal, phir 2, 3... jab tak time khatam)
 *   - alpha-beta pruning + move ordering (captures pehle)
 *   - quiescence search (capture chain poori dekhta hai, to piece muft mein nahi deta)
 *   - check extension (check mein ek chaal zyada sochta hai)
 *   - eval: material + piece-square tables + bishop pair + endgame king
 * Castling: root pe (bot ki apni chaal) poori tarah dekhi jaati hai. Search ke andar chess.js
 * ka castling band hai (kyunki ye 960 hai), isliye deeper lines mein castling nahi gini jaati.
 */
import { Chess } from "chess.js";
import { legalMoves, playMove, toFen } from "./chess960Engine";

const MATE = 100000;
const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

/* Level ke hisaab se: kitni depth, kitna time, kitni galti */
const CONFIG = {
  1: { depth: 1, time: 150, blunder: 0.35 }, // Easy
  2: { depth: 3, time: 600, blunder: 0 }, // Medium
  3: { depth: 6, time: 1800, blunder: 0 }, // Hard
};

/* Piece-square tables (white ke nazariye se, a8 pehle). Black ke liye mirror hote hain. */
const PST = {
  p: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
  n: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
  b: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
  r: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
  q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
  k: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
};

/* Position ka score, jis side ki baari hai uske nazariye se (centipawn) */
export function evaluate(chess) {
  const board = chess.board();
  let score = 0;
  let nonPawn = 0;
  let whiteBishops = 0;
  let blackBishops = 0;
  const kings = [];

  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = board[r][f];
      if (!p) continue;
      const sign = p.color === "w" ? 1 : -1;
      const idx = p.color === "w" ? r * 8 + f : (7 - r) * 8 + f;

      if (p.type === "k") {
        kings.push({ sign, idx, r, f });
        continue;
      }
      score += sign * (VAL[p.type] + PST[p.type][idx]);
      if (p.type !== "p") nonPawn += VAL[p.type];
      if (p.type === "b") {
        if (p.color === "w") whiteBishops++;
        else blackBishops++;
      }
    }
  }

  const endgame = nonPawn <= 2600;
  for (const k of kings) {
    if (endgame) {
      const centre = Math.max(Math.abs(k.r - 3.5), Math.abs(k.f - 3.5)); // 0.5 se 3.5
      score += k.sign * Math.round(30 - centre * 14);
    } else {
      score += k.sign * PST.k[k.idx];
    }
  }

  if (whiteBishops >= 2) score += 30;
  if (blackBishops >= 2) score -= 30;

  return chess.turn() === "w" ? score : -score;
}

/* captures pehle (bade piece ko chhote se khana sabse achha) */
function order(moves) {
  for (const m of moves) {
    m.s =
      (m.captured ? 1000 + 10 * VAL[m.captured] - VAL[m.piece] : 0) +
      (m.promotion ? 800 : 0);
  }
  moves.sort((a, b) => b.s - a.s);
}

const plain = (m) => ({ from: m.from, to: m.to, promotion: m.promotion });

function quiesce(chess, alpha, beta, ply, ctx, qd) {
  if ((++ctx.nodes & 2047) === 0 && Date.now() > ctx.deadline) ctx.stop = true;
  if (ctx.stop) return 0;

  const stand = evaluate(chess);
  if (stand >= beta) return beta;
  if (stand > alpha) alpha = stand;
  if (qd >= 6) return alpha;

  const moves = chess.moves({ verbose: true }).filter((m) => m.captured || m.promotion);
  order(moves);

  for (const m of moves) {
    chess.move(plain(m));
    const score = -quiesce(chess, -beta, -alpha, ply + 1, ctx, qd + 1);
    chess.undo();
    if (ctx.stop) return 0;
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }
  return alpha;
}

function negamax(chess, depth, alpha, beta, ply, ctx) {
  if ((++ctx.nodes & 2047) === 0 && Date.now() > ctx.deadline) ctx.stop = true;
  if (ctx.stop) return 0;

  const inCheck = chess.isCheck();
  if (inCheck && ply < ctx.maxPly) depth += 1; // check extension
  if (depth <= 0) return quiesce(chess, alpha, beta, ply, ctx, 0);

  const moves = chess.moves({ verbose: true });
  if (!moves.length) return inCheck ? -MATE + ply : 0; // mate ya stalemate
  order(moves);

  let best = -Infinity;
  for (const m of moves) {
    chess.move(plain(m));
    const score = -negamax(chess, depth - 1, -beta, -alpha, ply + 1, ctx);
    chess.undo();
    if (ctx.stop) return 0;
    if (score > best) best = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return best;
}

/* Game state se bot ki sabse achhi chaal. Return: { from, to, score, depth } ya null.
 * score = us side ke nazariye se centipawn (100 = ek pyada aage). */
export function searchBest(game, level = 2) {
  const cfg = CONFIG[level] || CONFIG[2];
  const legal = legalMoves(game);
  if (!legal.length) return null;
  if (legal.length === 1) return { from: legal[0].from, to: legal[0].to, score: 0, depth: 0 };

  // Easy: kabhi kabhi jaan-boojhkar random chaal
  if (cfg.blunder && Math.random() < cfg.blunder) {
    const m = legal[Math.floor(Math.random() * legal.length)];
    return { from: m.from, to: m.to, score: 0, depth: 0 };
  }

  const me = game.turn;
  const kids = [];
  for (const m of legal) {
    const next = playMove(game, m.from, m.to); // castling bhi yahin handle hoti hai
    if (!next) continue;
    let chess = null;
    let term = null;
    if (next.winner) term = next.winner === me ? MATE : next.winner === "draw" ? 0 : -MATE;
    else chess = new Chess(toFen(next), { skipValidation: true });
    kids.push({ m, chess, term, pre: term !== null ? term : -evaluate(chess) });
  }
  if (!kids.length) return null;
  kids.sort((a, b) => b.pre - a.pre);

  const ctx = { nodes: 0, deadline: Date.now() + cfg.time, stop: false, maxPly: cfg.depth + 8 };
  let best = kids[0];
  let bestScore = kids[0].pre;
  let bestDepth = 0;

  for (let d = 1; d <= cfg.depth; d++) {
    let alpha = -Infinity;
    let roundBest = null;

    for (const k of kids) {
      const s = k.term !== null ? k.term : -negamax(k.chess, d - 1, -Infinity, -alpha, 1, ctx);
      if (ctx.stop) break;
      if (s > alpha) {
        alpha = s;
        roundBest = k;
      }
    }
    if (ctx.stop || !roundBest) break; // adhoori depth chhod do, pichli depth ka jawab rakho

    best = roundBest;
    bestScore = alpha;
    bestDepth = d;
    kids.sort((a, b) => (a === best ? -1 : b === best ? 1 : 0)); // achhi chaal agli depth mein pehle
    if (Math.abs(alpha) > MATE - 200) break; // mate mil gaya
  }

  return { from: best.m.from, to: best.m.to, score: bestScore, depth: bestDepth };
}
