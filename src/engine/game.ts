import type { GameState, Square } from './types';
import type { Move } from './moves';
import { makeMove, unmakeMove } from './apply';
import type { Undo } from './apply';
import { isInCheck, legalMoves } from './check';
import { toFen } from './fen';
import { fileOf, rankOf } from './square';

export type DrawReason =
  | 'stalemate'
  | 'fifty-move'
  | 'threefold-repetition'
  | 'insufficient-material';

export type GameStatus =
  | { readonly kind: 'ongoing'; readonly check: boolean }
  | { readonly kind: 'checkmate'; readonly winner: 'w' | 'b' }
  | { readonly kind: 'draw'; readonly reason: DrawReason };

/** A game in progress: the current state plus the history needed to undo and detect repetition. */
export interface Game {
  readonly state: GameState;
  readonly history: Undo[];
  /** Position keys; `keys[i]` is the position after `i` moves (`keys[0]` is the start). */
  readonly keys: string[];
}

/**
 * Position identity for repetition: placement, side to move, castling rights and
 * en passant square, the last only when a legal en passant capture exists.
 */
export function positionKey(state: GameState): string {
  const [placement, turn, castling] = toFen(state).split(' ');
  let ep = '-';
  const target: Square | null = state.enPassant;
  if (target !== null) {
    const capturable = legalMoves(state).some(
      (m) =>
        m.to === target &&
        fileOf(m.from) !== fileOf(m.to) &&
        state.board[m.from]?.type === 'p' &&
        state.board[m.to] === null,
    );
    if (capturable) ep = String(target);
  }
  return `${placement} ${turn} ${castling} ${ep}`;
}

/** Starts a game from `initial`, which the game takes ownership of and mutates. */
export function createGame(initial: GameState): Game {
  return { state: initial, history: [], keys: [positionKey(initial)] };
}

/** Plays a legal move. Throws if it is not legal in the current position. */
export function playMove(game: Game, move: Move): void {
  const legal = legalMoves(game.state).some(
    (m) => m.from === move.from && m.to === move.to && m.promotion === move.promotion,
  );
  if (!legal) throw new Error('playMove: illegal move');
  game.history.push(makeMove(game.state, move));
  game.keys.push(positionKey(game.state));
}

/** Undoes the last move; returns false if there is nothing to undo. */
export function undoMove(game: Game): boolean {
  const undo = game.history.pop();
  if (!undo) return false;
  unmakeMove(game.state, undo);
  game.keys.pop();
  return true;
}

/** True if neither side can possibly deliver checkmate. */
export function hasInsufficientMaterial(state: GameState): boolean {
  let minors = 0;
  let knights = 0;
  const bishopColors = new Set<number>();
  for (let sq = 0; sq < 64; sq++) {
    const p = state.board[sq];
    if (!p || p.type === 'k') continue;
    if (p.type === 'n') {
      knights++;
      minors++;
    } else if (p.type === 'b') {
      bishopColors.add((fileOf(sq) + rankOf(sq)) % 2);
      minors++;
    } else {
      return false;
    }
  }
  if (minors <= 1) return true;
  // Only bishops, all on the same colour of square.
  return knights === 0 && bishopColors.size === 1;
}

export function gameStatus(game: Game): GameStatus {
  const { state } = game;
  const check = isInCheck(state, state.turn);
  if (legalMoves(state).length === 0) {
    return check
      ? { kind: 'checkmate', winner: state.turn === 'w' ? 'b' : 'w' }
      : { kind: 'draw', reason: 'stalemate' };
  }
  if (hasInsufficientMaterial(state)) return { kind: 'draw', reason: 'insufficient-material' };
  const key = game.keys[game.keys.length - 1];
  if (game.keys.filter((k) => k === key).length >= 3) {
    return { kind: 'draw', reason: 'threefold-repetition' };
  }
  if (state.halfmoveClock >= 100) return { kind: 'draw', reason: 'fifty-move' };
  return { kind: 'ongoing', check };
}
