import type { Board, Color, GameState, PieceType, Square } from './types';
import { fileOf, rankOf, squareFromCoords } from './square';
import type { Move } from './moves';
import { generateMoves } from './moves';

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

function inBounds(file: number, rank: number): boolean {
  return file >= 0 && file < 8 && rank >= 0 && rank < 8;
}

function hasPiece(
  board: Board,
  file: number,
  rank: number,
  color: Color,
  type: PieceType,
): boolean {
  if (!inBounds(file, rank)) return false;
  const p = board[squareFromCoords(file, rank)];
  return !!p && p.color === color && p.type === type;
}

/** True if any piece of colour `by` attacks `sq` (regardless of what is on `sq`). */
export function isSquareAttacked(board: Board, sq: Square, by: Color): boolean {
  const file = fileOf(sq);
  const rank = rankOf(sq);

  // A pawn of colour `by` attacks from one rank behind its direction of travel.
  const pawnRank = rank + (by === 'w' ? -1 : 1);
  if (hasPiece(board, file - 1, pawnRank, by, 'p') || hasPiece(board, file + 1, pawnRank, by, 'p')) {
    return true;
  }
  for (const [df, dr] of KNIGHT) if (hasPiece(board, file + df, rank + dr, by, 'n')) return true;
  for (const [df, dr] of ALL) if (hasPiece(board, file + df, rank + dr, by, 'k')) return true;

  const rays: [readonly Direction[], PieceType][] = [
    [DIAGONAL, 'b'],
    [ORTHOGONAL, 'r'],
  ];
  for (const [dirs, slider] of rays) {
    for (const [df, dr] of dirs) {
      let f = file + df;
      let r = rank + dr;
      while (inBounds(f, r)) {
        const p = board[squareFromCoords(f, r)];
        if (p) {
          if (p.color === by && (p.type === slider || p.type === 'q')) return true;
          break;
        }
        f += df;
        r += dr;
      }
    }
  }
  return false;
}

/** True if `color`'s king is attacked. A board with no such king is not in check. */
export function isInCheck(state: GameState, color: Color): boolean {
  const king = state.board.findIndex((p) => p?.type === 'k' && p.color === color);
  if (king < 0) return false;
  return isSquareAttacked(state.board, king, color === 'w' ? 'b' : 'w');
}

/** Fully legal moves for the side to move (no castling, en passant or promotion yet). */
export function legalMoves(state: GameState): Move[] {
  const { turn } = state;
  return generateMoves(state).filter((m) => {
    const board = state.board.slice();
    board[m.to] = board[m.from] ?? null;
    board[m.from] = null;
    return !isInCheck({ ...state, board }, turn);
  });
}
