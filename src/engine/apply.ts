import type { CastlingRights, GameState, Piece, Square } from './types';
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

/** Everything `unmakeMove` needs to restore the state before a move. */
export interface Undo {
  readonly move: Move;
  /** The piece that moved (a pawn, for promotions). */
  readonly piece: Piece;
  readonly captured: Piece | null;
  /** Square the captured piece stood on (differs from `move.to` for en passant). */
  readonly capturedSquare: Square;
  readonly castling: CastlingRights;
  readonly enPassant: Square | null;
  readonly halfmoveClock: number;
  readonly fullmoveNumber: number;
}

/** Rook squares for a castling king move, or null if the move is not castling. */
function castleRook(piece: Piece, move: Move): { from: Square; to: Square } | null {
  if (piece.type !== 'k') return null;
  const dx = fileOf(move.to) - fileOf(move.from);
  if (Math.abs(dx) !== 2) return null;
  const rank = rankOf(move.from);
  return {
    from: squareFromCoords(dx > 0 ? 7 : 0, rank),
    to: squareFromCoords(dx > 0 ? 5 : 3, rank),
  };
}

/**
 * Applies a move assumed to be pseudo-legal, mutating `state` in place
 * (board, castling rights, en passant target, clocks, side to move).
 * Returns the record `unmakeMove` needs to reverse it exactly.
 */
export function makeMove(state: GameState, move: Move): Undo {
  const board = state.board;
  const piece = board[move.from];
  if (!piece) throw new Error('makeMove: no piece on the from square');
  const prevCastling = { ...state.castling };
  const prevEnPassant = state.enPassant;
  const prevHalfmove = state.halfmoveClock;
  const prevFullmove = state.fullmoveNumber;
  let captured = board[move.to] ?? null;
  let capturedSquare = move.to;
  let enPassant: Square | null = null;

  board[move.from] = null;
  board[move.to] = move.promotion ? { color: piece.color, type: move.promotion } : piece;

  if (piece.type === 'p') {
    if (move.to === prevEnPassant && fileOf(move.from) !== fileOf(move.to) && !captured) {
      capturedSquare = squareFromCoords(fileOf(move.to), rankOf(move.from));
      captured = board[capturedSquare] ?? null;
      board[capturedSquare] = null;
    }
    if (Math.abs(rankOf(move.to) - rankOf(move.from)) === 2) {
      enPassant = (move.from + move.to) / 2;
    }
  } else if (piece.type === 'k') {
    if (piece.color === 'w') {
      state.castling.wK = false;
      state.castling.wQ = false;
    } else {
      state.castling.bK = false;
      state.castling.bQ = false;
    }
    const rook = castleRook(piece, move);
    if (rook) {
      board[rook.to] = board[rook.from] ?? null;
      board[rook.from] = null;
    }
  }
  rightsLostAt(move.from, state.castling);
  rightsLostAt(move.to, state.castling);

  state.halfmoveClock = piece.type === 'p' || captured ? 0 : prevHalfmove + 1;
  if (state.turn === 'b') state.fullmoveNumber++;
  state.turn = state.turn === 'w' ? 'b' : 'w';
  state.enPassant = enPassant;
  return {
    move,
    piece,
    captured,
    capturedSquare,
    castling: prevCastling,
    enPassant: prevEnPassant,
    halfmoveClock: prevHalfmove,
    fullmoveNumber: prevFullmove,
  };
}

/** Reverses `makeMove`, restoring `state` exactly as it was before the move. */
export function unmakeMove(state: GameState, undo: Undo): void {
  const { move, piece } = undo;
  const board = state.board;
  board[move.from] = piece;
  board[move.to] = null;
  if (undo.captured) board[undo.capturedSquare] = undo.captured;
  const rook = castleRook(piece, move);
  if (rook) {
    board[rook.from] = board[rook.to] ?? null;
    board[rook.to] = null;
  }
  state.castling = { ...undo.castling };
  state.enPassant = undo.enPassant;
  state.halfmoveClock = undo.halfmoveClock;
  state.fullmoveNumber = undo.fullmoveNumber;
  state.turn = piece.color;
}

/**
 * Applies a move assumed to be pseudo-legal and returns the new state
 * (the input is not mutated).
 */
export function applyMove(state: GameState, move: Move): GameState {
  const next: GameState = {
    ...state,
    board: state.board.slice(),
    castling: { ...state.castling },
  };
  makeMove(next, move);
  return next;
}
