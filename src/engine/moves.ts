import type { Board, Color, GameState, PieceType, Square } from './types';
import { fileOf, rankOf, squareFromCoords } from './square';

export type PromotionPiece = 'q' | 'r' | 'b' | 'n';
export const PROMOTION_PIECES: readonly PromotionPiece[] = ['q', 'r', 'b', 'n'];

export interface Move {
  readonly from: Square;
  readonly to: Square;
  /** Set only for pawn moves reaching the last rank. */
  readonly promotion?: PromotionPiece;
}

type Direction = readonly [file: number, rank: number];

const KNIGHT: readonly Direction[] = [
  [1, 2],
  [2, 1],
  [2, -1],
  [1, -2],
  [-1, -2],
  [-2, -1],
  [-2, 1],
  [-1, 2],
];
const DIAGONAL: readonly Direction[] = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
const ORTHOGONAL: readonly Direction[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const ALL: readonly Direction[] = [...DIAGONAL, ...ORTHOGONAL];

const STEP_DIRS: Partial<Record<PieceType, readonly Direction[]>> = { n: KNIGHT, k: ALL };
const SLIDE_DIRS: Partial<Record<PieceType, readonly Direction[]>> = {
  b: DIAGONAL,
  r: ORTHOGONAL,
  q: ALL,
};

function inBounds(file: number, rank: number): boolean {
  return file >= 0 && file < 8 && rank >= 0 && rank < 8;
}

function pushPawnMove(from: Square, to: Square, lastRank: number, out: Move[]): void {
  if (rankOf(to) === lastRank) {
    for (const promotion of PROMOTION_PIECES) out.push({ from, to, promotion });
  } else {
    out.push({ from, to });
  }
}

function pawnMoves(
  board: Board,
  from: Square,
  color: Color,
  enPassant: Square | null,
  out: Move[],
): void {
  const dir = color === 'w' ? 1 : -1;
  const startRank = color === 'w' ? 1 : 6;
  const lastRank = color === 'w' ? 7 : 0;
  const file = fileOf(from);
  const rank = rankOf(from);
  if (!inBounds(file, rank + dir)) return;

  const one = squareFromCoords(file, rank + dir);
  if (board[one] === null) {
    pushPawnMove(from, one, lastRank, out);
    if (rank === startRank) {
      const two = squareFromCoords(file, rank + 2 * dir);
      if (board[two] === null) out.push({ from, to: two });
    }
  }
  for (const df of [-1, 1]) {
    if (!inBounds(file + df, rank + dir)) continue;
    const to = squareFromCoords(file + df, rank + dir);
    const target = board[to];
    if (target && target.color !== color) pushPawnMove(from, to, lastRank, out);
    else if (!target && to === enPassant) out.push({ from, to });
  }
}

/**
 * Pseudo-legal moves for the side to move, including promotions (one move
 * per piece) and en passant. Ignores check and castling (see `legalMoves`).
 */
export function generateMoves(state: GameState): Move[] {
  const { board, turn } = state;
  const moves: Move[] = [];
  for (let from = 0; from < 64; from++) {
    const piece = board[from];
    if (!piece || piece.color !== turn) continue;
    if (piece.type === 'p') {
      pawnMoves(board, from, turn, state.enPassant, moves);
      continue;
    }
    const file = fileOf(from);
    const rank = rankOf(from);
    const steps = STEP_DIRS[piece.type];
    if (steps) {
      for (const [df, dr] of steps) {
        if (!inBounds(file + df, rank + dr)) continue;
        const to = squareFromCoords(file + df, rank + dr);
        const target = board[to];
        if (!target || target.color !== turn) moves.push({ from, to });
      }
      continue;
    }
    for (const [df, dr] of SLIDE_DIRS[piece.type] ?? []) {
      let f = file + df;
      let r = rank + dr;
      while (inBounds(f, r)) {
        const to = squareFromCoords(f, r);
        const target = board[to];
        if (target) {
          if (target.color !== turn) moves.push({ from, to });
          break;
        }
        moves.push({ from, to });
        f += df;
        r += dr;
      }
    }
  }
  return moves;
}
