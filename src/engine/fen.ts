import { nameToSquare, squareFromCoords, squareToName } from './square';
import type { Board, CastlingRights, Color, GameState, Piece, PieceType, Square } from './types';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const PIECE_TYPES: readonly string[] = ['p', 'n', 'b', 'r', 'q', 'k'];

function parseInteger(text: string, what: string, min: number): number {
  if (!/^\d+$/.test(text)) {
    throw new Error(`Invalid FEN: ${what} must be a non-negative integer, got "${text}"`);
  }
  const n = Number(text);
  if (n < min) throw new Error(`Invalid FEN: ${what} must be at least ${min}, got ${n}`);
  return n;
}

function parseBoard(placement: string): Board {
  const ranks = placement.split('/');
  if (ranks.length !== 8) throw new Error(`Invalid FEN: expected 8 ranks, got ${ranks.length}`);
  const board: Board = new Array<Piece | null>(64).fill(null);
  const kings = { w: 0, b: 0 };
  ranks.forEach((rankText, i) => {
    const rank = 7 - i;
    let file = 0;
    for (const ch of rankText) {
      if (/[1-8]/.test(ch)) {
        file += Number(ch);
      } else {
        const lower = ch.toLowerCase();
        if (!PIECE_TYPES.includes(lower)) {
          throw new Error(`Invalid FEN: unknown piece character "${ch}"`);
        }
        if (file > 7) throw new Error(`Invalid FEN: rank ${rank + 1} has too many squares`);
        const color: Color = ch === lower ? 'b' : 'w';
        board[squareFromCoords(file, rank)] = { color, type: lower as PieceType };
        if (lower === 'k') kings[color]++;
        file++;
      }
      if (file > 8) throw new Error(`Invalid FEN: rank ${rank + 1} has too many squares`);
    }
    if (file !== 8) throw new Error(`Invalid FEN: rank ${rank + 1} does not have 8 squares`);
  });
  if (kings.w !== 1 || kings.b !== 1) {
    throw new Error('Invalid FEN: each side must have exactly one king');
  }
  return board;
}

function parseCastling(text: string): CastlingRights {
  if (text === '-') return { wK: false, wQ: false, bK: false, bQ: false };
  if (text === '' || !/^K?Q?k?q?$/.test(text)) {
    throw new Error(`Invalid FEN: bad castling field "${text}"`);
  }
  return {
    wK: text.includes('K'),
    wQ: text.includes('Q'),
    bK: text.includes('k'),
    bQ: text.includes('q'),
  };
}

function validateCastling(board: Board, rights: CastlingRights): void {
  const checks: [boolean, Color, string, string, string][] = [
    [rights.wK, 'w', 'e1', 'h1', 'K'],
    [rights.wQ, 'w', 'e1', 'a1', 'Q'],
    [rights.bK, 'b', 'e8', 'h8', 'k'],
    [rights.bQ, 'b', 'e8', 'a8', 'q'],
  ];
  for (const [has, color, kingSq, rookSq, letter] of checks) {
    if (!has) continue;
    const king = board[nameToSquare(kingSq)];
    const rook = board[nameToSquare(rookSq)];
    if (king?.type !== 'k' || king.color !== color || rook?.type !== 'r' || rook.color !== color) {
      throw new Error(`Invalid FEN: castling right "${letter}" does not match king/rook placement`);
    }
  }
}

export function parseFen(fen: string): GameState {
  const fields = fen.trim().split(/\s+/);
  if (fields.length !== 6) throw new Error(`Invalid FEN: expected 6 fields, got ${fields.length}`);
  const [placement, side, castlingText, epText, halfText, fullText] = fields as [
    string,
    string,
    string,
    string,
    string,
    string,
  ];
  const board = parseBoard(placement);
  if (side !== 'w' && side !== 'b') {
    throw new Error(`Invalid FEN: side to move must be "w" or "b", got "${side}"`);
  }
  const castling = parseCastling(castlingText);
  validateCastling(board, castling);
  let enPassant: Square | null = null;
  if (epText !== '-') {
    if (!/^[a-h][36]$/.test(epText)) {
      throw new Error(`Invalid FEN: bad en passant square "${epText}"`);
    }
    const expectedRank = side === 'w' ? '6' : '3';
    if (epText[1] !== expectedRank) {
      throw new Error(
        `Invalid FEN: en passant square "${epText}" must be on rank ${expectedRank} when ${side === 'w' ? 'white' : 'black'} is to move`,
      );
    }
    enPassant = nameToSquare(epText);
  }
  return {
    board,
    turn: side,
    castling,
    enPassant,
    halfmoveClock: parseInteger(halfText, 'halfmove clock', 0),
    fullmoveNumber: parseInteger(fullText, 'fullmove number', 1),
  };
}

export function toFen(state: GameState): string {
  const ranks: string[] = [];
  for (let rank = 7; rank >= 0; rank--) {
    let text = '';
    let empty = 0;
    for (let file = 0; file < 8; file++) {
      const piece = state.board[squareFromCoords(file, rank)];
      if (!piece) {
        empty++;
        continue;
      }
      if (empty > 0) text += String(empty);
      empty = 0;
      text += piece.color === 'w' ? piece.type.toUpperCase() : piece.type;
    }
    if (empty > 0) text += String(empty);
    ranks.push(text);
  }
  const c = state.castling;
  const castling =
    `${c.wK ? 'K' : ''}${c.wQ ? 'Q' : ''}${c.bK ? 'k' : ''}${c.bQ ? 'q' : ''}` || '-';
  const ep = state.enPassant === null ? '-' : squareToName(state.enPassant);
  return `${ranks.join('/')} ${state.turn} ${castling} ${ep} ${state.halfmoveClock} ${state.fullmoveNumber}`;
}
