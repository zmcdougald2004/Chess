import type { CastlingRights, GameState, Square } from './types';
import type { Move } from './moves';
import { fileOf, rankOf, squareFromCoords } from './square';

const A1 = 0;
const H1 = 7;
const A8 = 56;
const H8 = 63;

/** Rook home squares: a move from or capture on one removes that castling right. */
function rightsLostAt(sq: Square, rights: CastlingRights): void {
  if (sq === A1) rights.wQ = false;
  else if (sq === H1) rights.wK = false;
  else if (sq === A8) rights.bQ = false;
  else if (sq === H8) rights.bK = false;
}

/**
 * Applies a move assumed to be pseudo-legal and returns the new state
 * (the input is not mutated). Handles castling, en passant, promotion,
 * castling rights, en passant target, clocks and side to move.
 */
export function applyMove(state: GameState, move: Move): GameState {
  const board = state.board.slice();
  const piece = board[move.from];
  if (!piece) throw new Error('applyMove: no piece on the from square');
  const castling = { ...state.castling };
  let captured = board[move.to] !== null;
  let enPassant: Square | null = null;

  board[move.from] = null;
  board[move.to] = move.promotion ? { color: piece.color, type: move.promotion } : piece;

  if (piece.type === 'p') {
    if (move.to === state.enPassant && fileOf(move.from) !== fileOf(move.to) && !captured) {
      board[squareFromCoords(fileOf(move.to), rankOf(move.from))] = null;
      captured = true;
    }
    if (Math.abs(rankOf(move.to) - rankOf(move.from)) === 2) {
      enPassant = (move.from + move.to) / 2;
    }
  } else if (piece.type === 'k') {
    if (piece.color === 'w') {
      castling.wK = false;
      castling.wQ = false;
    } else {
      castling.bK = false;
      castling.bQ = false;
    }
    const dx = fileOf(move.to) - fileOf(move.from);
    if (Math.abs(dx) === 2) {
      const rank = rankOf(move.from);
      const rookFrom = squareFromCoords(dx > 0 ? 7 : 0, rank);
      const rookTo = squareFromCoords(dx > 0 ? 5 : 3, rank);
      board[rookTo] = board[rookFrom] ?? null;
      board[rookFrom] = null;
    }
  }
  rightsLostAt(move.from, castling);
  rightsLostAt(move.to, castling);

  return {
    board,
    turn: state.turn === 'w' ? 'b' : 'w',
    castling,
    enPassant,
    halfmoveClock: piece.type === 'p' || captured ? 0 : state.halfmoveClock + 1,
    fullmoveNumber: state.fullmoveNumber + (state.turn === 'b' ? 1 : 0),
  };
}
