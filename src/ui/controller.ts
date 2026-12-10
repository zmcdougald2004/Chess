import { createGame, gameStatus, isInCheck, legalMoves, playMove } from '../engine';
import type { Game, GameState, GameStatus, Move, PromotionPiece, Square } from '../engine';

const DRAW_TEXT = {
  stalemate: 'Draw by stalemate',
  'fifty-move': 'Draw by the fifty-move rule',
  'threefold-repetition': 'Draw by threefold repetition',
  'insufficient-material': 'Draw by insufficient material',
} as const;

/** A pawn move waiting for the player to pick a promotion piece. */
export interface PendingPromotion {
  readonly from: Square;
  readonly to: Square;
  readonly options: readonly PromotionPiece[];
}

/** Click-to-move logic. Chess rules come from the engine; this only tracks selection. */
export class GameController {
  private game: Game;
  private selectedSquare: Square | null = null;
  private pendingPromotion: PendingPromotion | null = null;
  private readonly initial: GameState;

  /** The game keeps its own copy of `initial`, so `reset()` can start over from it. */
  constructor(initial: GameState) {
    this.initial = structuredClone(initial);
    this.game = createGame(structuredClone(this.initial));
  }

  get state(): GameState {
    return this.game.state;
  }

  get selected(): Square | null {
    return this.selectedSquare;
  }

  get promotion(): PendingPromotion | null {
    return this.pendingPromotion;
  }

  get status(): GameStatus {
    return gameStatus(this.game);
  }

  get isOver(): boolean {
    return this.status.kind !== 'ongoing';
  }

  /** The square of the king in check, if the side to move is in check. */
  get checkSquare(): Square | null {
    const { board, turn } = this.game.state;
    if (!isInCheck(this.game.state, turn)) return null;
    const sq = board.findIndex((p) => p?.type === 'k' && p.color === turn);
    return sq < 0 ? null : sq;
  }

  /** Legal destinations for the selected piece. */
  get targets(): Square[] {
    const from = this.selectedSquare;
    if (from === null) return [];
    const tos = legalMoves(this.game.state)
      .filter((m) => m.from === from)
      .map((m) => m.to);
    return [...new Set(tos)];
  }

  get turnText(): string {
    const s = this.status;
    if (s.kind === 'checkmate') return `Checkmate. ${s.winner === 'w' ? 'White' : 'Black'} wins`;
    if (s.kind === 'draw') return DRAW_TEXT[s.reason];
    const side = this.game.state.turn === 'w' ? 'White' : 'Black';
    return s.check ? `${side} to move (check)` : `${side} to move`;
  }

  /** Starts a new game from the initial position. */
  reset(): void {
    this.game = createGame(structuredClone(this.initial));
    this.selectedSquare = null;
    this.pendingPromotion = null;
  }

  /** Plays the pending promotion with the chosen piece. Returns true if a move was made. */
  choosePromotion(piece: PromotionPiece): boolean {
    const p = this.pendingPromotion;
    if (!p || !p.options.includes(piece)) return false;
    playMove(this.game, { from: p.from, to: p.to, promotion: piece });
    this.selectedSquare = null;
    this.pendingPromotion = null;
    return true;
  }

  /** Dismisses the promotion picker without moving. */
  cancelPromotion(): boolean {
    if (!this.pendingPromotion) return false;
    this.pendingPromotion = null;
    return true;
  }

  /** Handles a click on a square. Returns true if anything changed. */
  click(sq: Square): boolean {
    if (this.pendingPromotion) return this.cancelPromotion();
    if (this.isOver) return false;
    const from = this.selectedSquare;
    if (from !== null && this.targets.includes(sq)) {
      const candidates: Move[] = legalMoves(this.game.state).filter(
        (m) => m.from === from && m.to === sq,
      );
      const first = candidates[0];
      if (!first) return false;
      if (first.promotion) {
        const options = candidates.flatMap((m) => (m.promotion ? [m.promotion] : []));
        this.pendingPromotion = { from, to: sq, options };
        return true;
      }
      playMove(this.game, first);
      this.selectedSquare = null;
      return true;
    }
    if (sq === from) {
      this.selectedSquare = null;
      return true;
    }
    if (legalMoves(this.game.state).some((m) => m.from === sq)) {
      this.selectedSquare = sq;
      return true;
    }
    if (from !== null) {
      this.selectedSquare = null;
      return true;
    }
    return false;
  }
}
