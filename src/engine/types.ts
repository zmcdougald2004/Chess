export type Color = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

export interface Piece {
  readonly color: Color;
  readonly type: PieceType;
}

/** Square index 0..63: a1 = 0, b1 = 1, ..., h1 = 7, a2 = 8, ..., h8 = 63. */
export type Square = number;

/** 64 entries indexed by Square; null means empty. */
export type Board = (Piece | null)[];

export interface CastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

export interface GameState {
  board: Board;
  turn: Color;
  castling: CastlingRights;
  /** En passant target square, or null. */
  enPassant: Square | null;
  halfmoveClock: number;
  fullmoveNumber: number;
}
