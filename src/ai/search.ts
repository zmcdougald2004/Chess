import { legalMoves, isInCheck, makeMove, unmakeMove } from '../engine';
import type { GameState, Move, PieceType } from '../engine';

const VALUE: Record<PieceType, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const MATE = 100000;

// Piece-square bonuses in centipawns, written from White's point of view with rank 8 first
// (so the first row is the far side of the board). Black's squares are mirrored vertically.
// prettier-ignore
const PST: Record<PieceType, readonly number[]> = {
  p: [
    0, 0, 0, 0, 0, 0, 0, 0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
    5, 5, 10, 25, 25, 10, 5, 5,
    0, 0, 0, 20, 20, 0, 0, 0,
    5, -5, -10, 0, 0, -10, -5, 5,
    5, 10, 10, -20, -20, 10, 10, 5,
    0, 0, 0, 0, 0, 0, 0, 0,
  ],
  n: [
    -50, -40, -30, -30, -30, -30, -40, -50,
    -40, -20, 0, 0, 0, 0, -20, -40,
    -30, 0, 10, 15, 15, 10, 0, -30,
    -30, 5, 15, 20, 20, 15, 5, -30,
    -30, 0, 15, 20, 20, 15, 0, -30,
    -30, 5, 10, 15, 15, 10, 5, -30,
    -40, -20, 0, 5, 5, 0, -20, -40,
    -50, -40, -30, -30, -30, -30, -40, -50,
  ],
  b: [
    -20, -10, -10, -10, -10, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 10, 10, 5, 0, -10,
    -10, 5, 5, 10, 10, 5, 5, -10,
    -10, 0, 10, 10, 10, 10, 0, -10,
    -10, 10, 10, 10, 10, 10, 10, -10,
    -10, 5, 0, 0, 0, 0, 5, -10,
    -20, -10, -10, -10, -10, -10, -10, -20,
  ],
  r: [
    0, 0, 0, 0, 0, 0, 0, 0,
    5, 10, 10, 10, 10, 10, 10, 5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    0, 0, 0, 5, 5, 0, 0, 0,
  ],
  q: [
    -20, -10, -10, -5, -5, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 5, 5, 5, 0, -10,
    -5, 0, 5, 5, 5, 5, 0, -5,
    0, 0, 5, 5, 5, 5, 0, -5,
    -10, 5, 5, 5, 5, 5, 0, -10,
    -10, 0, 5, 0, 0, 0, 0, -10,
    -20, -10, -10, -5, -5, -10, -10, -20,
  ],
  k: [
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -20, -30, -30, -40, -40, -30, -30, -20,
    -10, -20, -20, -20, -20, -20, -20, -10,
    20, 20, 0, 0, 0, 0, 20, 20,
    20, 30, 10, 0, 0, 10, 30, 20,
  ],
};

/** Positional bonus for `type` of `color` on square `sq` (0 = a1). */
export function pieceSquareBonus(type: PieceType, color: 'w' | 'b', sq: number): number {
  const rank = Math.floor(sq / 8);
  const file = sq % 8;
  const row = color === 'w' ? 7 - rank : rank;
  return PST[type][row * 8 + file] ?? 0;
}

/** Material plus piece-square balance in centipawns from the point of view of `color`. */
export function evaluate(state: GameState, color: 'w' | 'b'): number {
  let score = 0;
  state.board.forEach((piece, sq) => {
    if (!piece) return;
    const v = VALUE[piece.type] + pieceSquareBonus(piece.type, piece.color, sq);
    score += piece.color === color ? v : -v;
  });
  return score;
}

/** Cheap move ordering: captures of valuable pieces by cheap ones first, then promotions. */
function ordered(state: GameState, moves: Move[]): Move[] {
  const key = (m: Move): number => {
    const victim = state.board[m.to];
    const mover = state.board[m.from];
    let k = 0;
    if (victim) k += 10 * VALUE[victim.type] - (mover ? VALUE[mover.type] : 0);
    if (m.promotion) k += VALUE[m.promotion];
    return k;
  };
  return moves
    .map((m) => ({ m, k: key(m) }))
    .sort((a, b) => b.k - a.k)
    .map((x) => x.m);
}

/** Most extra plies quiescence search may add, so a long capture chain can't stall the worker. */
const MAX_QUIESCENCE_PLIES = 6;
/** Safety margin in centipawns for delta pruning in quiescence search. */
const DELTA = 200;

function isEnPassant(state: GameState, m: Move): boolean {
  return state.board[m.from]?.type === 'p' && m.to === state.enPassant;
}

/**
 * Searches only captures (all evasions when in check) until the position is quiet, so the
 * evaluation is never taken in the middle of a capture sequence. Quiet promotions are left out
 * on purpose: counting them here would let the root put a promotion off forever.
 */
function quiesce(state: GameState, qdepth: number, ply: number, alpha: number, beta: number): number {
  const moves = legalMoves(state);
  const inCheck = isInCheck(state, state.turn);
  if (moves.length === 0) return inCheck ? -MATE + ply : 0;
  let best = -Infinity;
  if (!inCheck) {
    // Standing pat: the side to move may decline every capture.
    best = evaluate(state, state.turn);
    if (best >= beta) return best;
    if (best > alpha) alpha = best;
  }
  if (qdepth === 0) return inCheck ? evaluate(state, state.turn) : best;
  const noisy = inCheck
    ? moves
    : moves.filter((m) => state.board[m.to] || isEnPassant(state, m));
  const standPat = best;
  for (const move of ordered(state, noisy)) {
    // Delta pruning: a capture that can't lift the score near alpha even with a margin is skipped.
    const victim = state.board[move.to];
    if (!inCheck && !move.promotion && standPat + (victim ? VALUE[victim.type] : 100) + DELTA < alpha) {
      continue;
    }
    const undo = makeMove(state, move);
    const score = -quiesce(state, qdepth - 1, ply + 1, -beta, -alpha);
    unmakeMove(state, undo);
    if (score > best) best = score;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

/** Negamax with alpha-beta pruning. Score is for the side to move. */
function negamax(
  state: GameState,
  depth: number,
  ply: number,
  alpha: number,
  beta: number,
  quiet: boolean,
): number {
  if (depth === 0 && quiet) return quiesce(state, MAX_QUIESCENCE_PLIES, ply, alpha, beta);
  const moves = legalMoves(state);
  if (moves.length === 0) return isInCheck(state, state.turn) ? -MATE + ply : 0;
  if (depth === 0) return evaluate(state, state.turn);
  let best = -Infinity;
  for (const move of ordered(state, moves)) {
    const undo = makeMove(state, move);
    const score = -negamax(state, depth - 1, ply + 1, -beta, -alpha, quiet);
    unmakeMove(state, undo);
    if (score > best) best = score;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

/** Named difficulty levels and the search depth (in plies) each one uses. */
export const DIFFICULTY_DEPTH = { easy: 1, medium: 2, hard: 4 } as const;
export type Difficulty = keyof typeof DIFFICULTY_DEPTH;

/**
 * Picks a move for the side to move by minimax with alpha-beta pruning to `depth` plies,
 * scoring leaves by material and piece-square tables. With `quiescence` (on by default from
 * depth 2, so Easy stays shortsighted) captures are searched on past the horizon.
 * Returns null when there are no legal moves.
 * Moves that tie for best are chosen between at random using `rng` (returns [0, 1)).
 * The input state is not changed. Fifty-move and repetition draws are not considered.
 */
export function findBestMove(
  input: GameState,
  depth: number,
  rng: () => number = Math.random,
  quiescence: boolean = depth > 1,
): Move | null {
  const state = structuredClone(input);
  const moves = ordered(state, legalMoves(state));
  if (moves.length === 0) return null;
  const plies = Math.max(1, Math.floor(depth));
  let best: Move[] = [];
  let bestScore = -Infinity;
  for (const move of moves) {
    const undo = makeMove(state, move);
    // Scores are integers, so a window one below the best keeps ties exact instead of pruned.
    const alpha = bestScore === -Infinity ? -Infinity : bestScore - 1;
    const score = -negamax(state, plies - 1, 1, -Infinity, -alpha, quiescence);
    unmakeMove(state, undo);
    if (score > bestScore) {
      bestScore = score;
      best = [move];
    } else if (score === bestScore) {
      best.push(move);
    }
  }
  const pick = best[Math.min(best.length - 1, Math.floor(rng() * best.length))];
  if (!pick) return null;
  return { from: pick.from, to: pick.to, ...(pick.promotion ? { promotion: pick.promotion } : {}) };
}
