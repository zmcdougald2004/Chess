import { legalMoves, isInCheck, makeMove, unmakeMove } from '../engine';
import type { GameState, Move, PieceType } from '../engine';

const VALUE: Record<PieceType, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const MATE = 100000;

/** Material balance in centipawns from the point of view of `color`. */
export function evaluate(state: GameState, color: 'w' | 'b'): number {
  let score = 0;
  for (const piece of state.board) {
    if (!piece) continue;
    score += piece.color === color ? VALUE[piece.type] : -VALUE[piece.type];
  }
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

/** Negamax with alpha-beta pruning. Score is for the side to move. */
function negamax(state: GameState, depth: number, ply: number, alpha: number, beta: number): number {
  const moves = legalMoves(state);
  if (moves.length === 0) return isInCheck(state, state.turn) ? -MATE + ply : 0;
  if (depth === 0) return evaluate(state, state.turn);
  let best = -Infinity;
  for (const move of ordered(state, moves)) {
    const undo = makeMove(state, move);
    const score = -negamax(state, depth - 1, ply + 1, -beta, -alpha);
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
 * scoring leaves by material. Returns null when there are no legal moves.
 * Moves that tie for best are chosen between at random using `rng` (returns [0, 1)).
 * The input state is not changed. Fifty-move and repetition draws are not considered.
 */
export function findBestMove(
  input: GameState,
  depth: number,
  rng: () => number = Math.random,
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
    const score = -negamax(state, plies - 1, 1, -Infinity, -alpha);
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
