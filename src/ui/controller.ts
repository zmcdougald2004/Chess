import { applyMove, legalMoves } from '../engine';
import type { GameState, Square } from '../engine';

/** Click-to-move logic. Chess rules come from the engine; this only tracks selection. */
export class GameController {
  private current: GameState;
  private selectedSquare: Square | null = null;

  constructor(initial: GameState) {
    this.current = initial;
  }

  get state(): GameState {
    return this.current;
  }

  get selected(): Square | null {
    return this.selectedSquare;
  }

  /** Legal destinations for the selected piece. */
  get targets(): Square[] {
    const from = this.selectedSquare;
    if (from === null) return [];
    return legalMoves(this.current)
      .filter((m) => m.from === from)
      .map((m) => m.to);
  }

  get turnText(): string {
    return this.current.turn === 'w' ? 'White to move' : 'Black to move';
  }

  /** Handles a click on a square. Returns true if anything changed. */
  click(sq: Square): boolean {
    const from = this.selectedSquare;
    if (from !== null && this.targets.includes(sq)) {
      this.current = applyMove(this.current, { from, to: sq });
      this.selectedSquare = null;
      return true;
    }
    if (sq === from) {
      this.selectedSquare = null;
      return true;
    }
    if (legalMoves(this.current).some((m) => m.from === sq)) {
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
