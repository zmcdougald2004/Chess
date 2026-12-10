import type { Board, Color, GameState, PieceType, Square } from './types';
import { fileOf, rankOf, squareFromCoords } from './square';
import type { Move } from './moves';
import { generateMoves } from './moves';
import { makeMove, unmakeMove } from './apply';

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

/** The square of `color`'s king, or null if the board has none. */
export function kingSquare(board: Board, color: Color): Square | null {
  const sq = board.findIndex((p) => p?.type === 'k' && p.color === color);
  return sq < 0 ? null : sq;
}

/** True if `color`'s king is attacked. A board with no such king is not in check. */
export function isInCheck(state: GameState, color: Color): boolean {
  const king = kingSquare(state.board, color);
  if (king === null) return false;
  return isSquareAttacked(state.board, king, color === 'w' ? 'b' : 'w');
}

interface CastleSide {
  right: boolean;
  rookFile: number;
  /** Files that must be empty. */
  empty: number[];
  /** Files the king crosses or lands on; must not be attacked. */
  path: number[];
  kingTo: number;
}

function castlingMoves(state: GameState): Move[] {
  const { board, turn, castling } = state;
  const rank = turn === 'w' ? 0 : 7;
  const enemy = turn === 'w' ? 'b' : 'w';
  const kingSq = squareFromCoords(4, rank);
  const king = board[kingSq];
  if (!king || king.type !== 'k' || king.color !== turn) return [];
  if (isSquareAttacked(board, kingSq, enemy)) return [];
  const sides: CastleSide[] = [
    { right: turn === 'w' ? castling.wK : castling.bK, rookFile: 7, empty: [5, 6], path: [5, 6], kingTo: 6 },
    { right: turn === 'w' ? castling.wQ : castling.bQ, rookFile: 0, empty: [1, 2, 3], path: [3, 2], kingTo: 2 },
  ];
  const moves: Move[] = [];
  for (const side of sides) {
    if (!side.right) continue;
    const rook = board[squareFromCoords(side.rookFile, rank)];
    if (!rook || rook.type !== 'r' || rook.color !== turn) continue;
    if (side.empty.some((f) => board[squareFromCoords(f, rank)] !== null)) continue;
    if (side.path.some((f) => isSquareAttacked(board, squareFromCoords(f, rank), enemy))) continue;
    moves.push({ from: kingSq, to: squareFromCoords(side.kingTo, rank) });
  }
  return moves;
}

/**
 * Fully legal moves for the side to move, including castling, en passant and promotion.
 * Uses make/unmake on `state` internally; it is restored before returning.
 */
export function legalMoves(state: GameState): Move[] {
  const { turn } = state;
  const legal = generateMoves(state).filter((m) => {
    const undo = makeMove(state, m);
    const ok = !isInCheck(state, turn);
    unmakeMove(state, undo);
    return ok;
  });
  return [...legal, ...castlingMoves(state)];
}
