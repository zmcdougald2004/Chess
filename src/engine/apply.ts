import type { Move } from './moves';
import type { GameState } from './types';

/**
 * Plays a move on a copy of the state. Basic moves only: castling, en passant
 * and promotion are not handled yet (see M1.4), and castling rights are untouched.
 */
export function applyMove(state: GameState, move: Move): GameState {
  const board = state.board.slice();
  const piece = board[move.from] ?? null;
  const isCapture = board[move.to] != null;
  board[move.to] = piece;
  board[move.from] = null;
  return {
    ...state,
    board,
    turn: state.turn === 'w' ? 'b' : 'w',
    enPassant: null,
    halfmoveClock: piece?.type === 'p' || isCapture ? 0 : state.halfmoveClock + 1,
    fullmoveNumber: state.turn === 'b' ? state.fullmoveNumber + 1 : state.fullmoveNumber,
  };
}
