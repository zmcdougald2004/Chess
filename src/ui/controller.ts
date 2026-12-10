import {
  createGame,
  gameStatus,
  isInCheck,
  kingSquare,
  legalMoves,
  playMove,
  toPgn,
  toSan,
  undoMove,
} from '../engine';
import type {
  Game,
  GameState,
  GameStatus,
  Move,
  Piece,
  PieceType,
  PromotionPiece,
  Square,
} from '../engine';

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

/** A move in a form that can be stored as JSON. */
export interface StoredMove {
  readonly from: Square;
  readonly to: Square;
  readonly promotion?: PromotionPiece;
}

/** One numbered row of the move list. */
export interface MoveRow {
  readonly number: number;
  readonly white?: string;
  readonly black?: string;
}

/** The squares of the most recent move. */
export interface LastMove {
  readonly from: Square;
  readonly to: Square;
}

interface PlayedMove extends LastMove {
  /** The piece this move captured, if any. */
  readonly captured: Piece | null;
}

const CAPTURE_ORDER: readonly PieceType[] = ['q', 'r', 'b', 'n', 'p'];

/** Click-to-move logic. Chess rules come from the engine; this only tracks selection. */
export class GameController {
  private game: Game;
  private selectedSquare: Square | null = null;
  private pendingPromotion: PendingPromotion | null = null;
  private readonly initial: GameState;
  private readonly sans: string[] = [];
  private readonly played: PlayedMove[] = [];
  private isFlipped = false;

  /** While true, clicks and drags are ignored (used when the computer is to move). */
  inputLocked = false;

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

  /** True when the board is shown from Black's side. */
  get flipped(): boolean {
    return this.isFlipped;
  }

  /** The moves played so far in SAN, in numbered pairs. */
  get moveList(): MoveRow[] {
    const blackFirst = this.initial.turn === 'b';
    const rows: { number: number; white?: string; black?: string }[] = [];
    this.sans.forEach((san, i) => {
      const n = i + (blackFirst ? 1 : 0);
      const last = rows[rows.length - 1];
      if (n % 2 === 0) {
        rows.push({ number: this.initial.fullmoveNumber + n / 2, white: san });
      } else if (last && i > 0) {
        last.black = san;
      } else {
        rows.push({ number: this.initial.fullmoveNumber + (n - 1) / 2, black: san });
      }
    });
    return rows;
  }

  /** From and to squares of the last move played, or null at the start. */
  get lastMove(): LastMove | null {
    const m = this.played[this.played.length - 1];
    return m ? { from: m.from, to: m.to } : null;
  }

  /** Number of moves played so far. */
  get plies(): number {
    return this.played.length;
  }

  /** True if the last move played was a capture. */
  get lastMoveWasCapture(): boolean {
    return this.played[this.played.length - 1]?.captured != null;
  }

  /** Pieces captured by `color` (so they are the opponent's pieces), most valuable first. */
  capturedBy(color: 'w' | 'b'): Piece[] {
    const taken = this.played.flatMap((m) =>
      m.captured && m.captured.color !== color ? [m.captured] : [],
    );
    return taken.sort((a, b) => CAPTURE_ORDER.indexOf(a.type) - CAPTURE_ORDER.indexOf(b.type));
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
    return isInCheck(this.game.state, turn) ? kingSquare(board, turn) : null;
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

  /** The moves played so far, for saving. */
  get moves(): StoredMove[] {
    return this.game.history.map(({ move }) =>
      move.promotion
        ? { from: move.from, to: move.to, promotion: move.promotion }
        : { from: move.from, to: move.to },
    );
  }

  /** The game as PGN. */
  get pgn(): string {
    return toPgn(this.game);
  }

  /**
   * Replaces the game with `moves` played from the initial position.
   * If any move is illegal the game is reset and false is returned.
   */
  replay(moves: readonly StoredMove[]): boolean {
    this.reset();
    for (const m of moves) {
      const legal = legalMoves(this.game.state).some(
        (l) => l.from === m.from && l.to === m.to && l.promotion === m.promotion,
      );
      if (!legal) {
        this.reset();
        return false;
      }
      this.play(m);
    }
    return true;
  }

  /** Starts a new game from the initial position. */
  reset(): void {
    this.game = createGame(structuredClone(this.initial));
    this.selectedSquare = null;
    this.pendingPromotion = null;
    this.sans.length = 0;
    this.played.length = 0;
  }

  /** Shows the board from the other side. */
  flip(): void {
    this.isFlipped = !this.isFlipped;
  }

  /** Takes back the last move. Returns true if a move was undone. */
  undo(): boolean {
    if (!undoMove(this.game)) return false;
    this.sans.pop();
    this.played.pop();
    this.selectedSquare = null;
    this.pendingPromotion = null;
    return true;
  }

  private play(move: Move): void {
    const { board, enPassant } = this.game.state;
    const mover = board[move.from];
    let captured = board[move.to] ?? null;
    if (!captured && mover?.type === 'p' && move.to === enPassant && move.from % 8 !== move.to % 8) {
      captured = { color: mover.color === 'w' ? 'b' : 'w', type: 'p' };
    }
    const san = toSan(this.game.state, move);
    playMove(this.game, move);
    this.sans.push(san);
    this.played.push({ from: move.from, to: move.to, captured });
  }

  /** Plays a move chosen by someone other than the person clicking (the computer). False if illegal. */
  playMove(m: StoredMove): boolean {
    const legal = legalMoves(this.game.state).some(
      (l) => l.from === m.from && l.to === m.to && l.promotion === m.promotion,
    );
    if (!legal) return false;
    this.play(m);
    this.selectedSquare = null;
    this.pendingPromotion = null;
    return true;
  }

  /** Plays the pending promotion with the chosen piece. Returns true if a move was made. */
  choosePromotion(piece: PromotionPiece): boolean {
    const p = this.pendingPromotion;
    if (!p || !p.options.includes(piece)) return false;
    this.play({ from: p.from, to: p.to, promotion: piece });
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

  /** Clears the selection. Returns true if there was one. */
  clearSelection(): boolean {
    if (this.selectedSquare === null) return false;
    this.selectedSquare = null;
    return true;
  }

  /** Handles a click on a square. Returns true if anything changed. */
  click(sq: Square): boolean {
    if (this.inputLocked) return false;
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
      this.play(first);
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
