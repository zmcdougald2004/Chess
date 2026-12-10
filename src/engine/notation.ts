import type { GameState, PieceType } from './types';
import type { Move } from './moves';
import { applyMove, unmakeMove } from './apply';
import { isInCheck, legalMoves } from './check';
import { START_FEN, toFen } from './fen';
import type { Game } from './game';
import { gameStatus } from './game';
import { fileOf, rankOf, squareToName } from './square';

const PIECE_LETTER: Record<PieceType, string> = { p: '', n: 'N', b: 'B', r: 'R', q: 'Q', k: 'K' };

/**
 * Standard Algebraic Notation for a legal `move` in `state` (not mutated),
 * including disambiguation and the `+` / `#` suffix.
 */
export function toSan(state: GameState, move: Move): string {
  const piece = state.board[move.from];
  if (!piece) throw new Error('toSan: no piece on the from square');
  const legal = legalMoves(state);
  if (
    !legal.some((m) => m.from === move.from && m.to === move.to && m.promotion === move.promotion)
  ) {
    throw new Error('toSan: illegal move');
  }

  let san: string;
  const dx = fileOf(move.to) - fileOf(move.from);
  if (piece.type === 'k' && Math.abs(dx) === 2) {
    san = dx > 0 ? 'O-O' : 'O-O-O';
  } else {
    const capture =
      state.board[move.to] !== null ||
      (piece.type === 'p' && fileOf(move.from) !== fileOf(move.to));
    const dest = squareToName(move.to);
    const from = squareToName(move.from);
    if (piece.type === 'p') {
      san = (capture ? `${from.charAt(0)}x` : '') + dest;
      if (move.promotion) san += `=${move.promotion.toUpperCase()}`;
    } else {
      const others = legal.filter(
        (m) => m.to === move.to && m.from !== move.from && state.board[m.from]?.type === piece.type,
      );
      let dis = '';
      if (others.length > 0) {
        const sameFile = others.some((m) => fileOf(m.from) === fileOf(move.from));
        const sameRank = others.some((m) => rankOf(m.from) === rankOf(move.from));
        if (!sameFile) dis = from.charAt(0);
        else if (!sameRank) dis = from.charAt(1);
        else dis = from;
      }
      san = `${PIECE_LETTER[piece.type]}${dis}${capture ? 'x' : ''}${dest}`;
    }
  }

  const next = applyMove(state, move);
  if (isInCheck(next, next.turn)) {
    san += legalMoves(next).length === 0 ? '#' : '+';
  }
  return san;
}

function stripSan(san: string): string {
  return san
    .replace(/[+#!?]+$/, '')
    .replace(/^0-0-0$/, 'O-O-O')
    .replace(/^0-0$/, 'O-O');
}

/** Finds the legal move in `state` matching a SAN string, or null if none does. */
export function parseSan(state: GameState, san: string): Move | null {
  const target = stripSan(san.trim());
  for (const move of legalMoves(state)) {
    if (stripSan(toSan(state, move)) === target) return move;
  }
  return null;
}

export type PgnResult = '1-0' | '0-1' | '1/2-1/2' | '*';

export interface PgnHeaders {
  Event?: string;
  Site?: string;
  Date?: string;
  Round?: string;
  White?: string;
  Black?: string;
  /** Overrides the result derived from the game status. */
  Result?: PgnResult;
}

export function pgnResult(game: Game): PgnResult {
  const status = gameStatus(game);
  if (status.kind === 'checkmate') return status.winner === 'w' ? '1-0' : '0-1';
  if (status.kind === 'draw') return '1/2-1/2';
  return '*';
}

function escapeTag(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

const PGN_LINE_WIDTH = 80;

/** Joins tokens with spaces, starting a new line before any token that would pass `width` columns. */
function wrapTokens(tokens: string[], width: number): string {
  const lines: string[] = [];
  let line = '';
  for (const token of tokens) {
    if (line !== '' && line.length + 1 + token.length > width) {
      lines.push(line);
      line = token;
    } else {
      line = line === '' ? token : `${line} ${token}`;
    }
  }
  if (line !== '') lines.push(line);
  return lines.join('\n');
}

/** Exports the game as PGN: Seven Tag Roster, numbered movetext (wrapped at 80 columns) and result. */
export function toPgn(game: Game, headers: PgnHeaders = {}): string {
  // Rewind a copy of the state to the starting position.
  const start: GameState = {
    ...game.state,
    board: game.state.board.slice(),
    castling: { ...game.state.castling },
  };
  for (let i = game.history.length - 1; i >= 0; i--) {
    const undo = game.history[i];
    if (undo) unmakeMove(start, undo);
  }

  const result = headers.Result ?? pgnResult(game);
  const tags: [string, string][] = [
    ['Event', headers.Event ?? '?'],
    ['Site', headers.Site ?? '?'],
    ['Date', headers.Date ?? '????.??.??'],
    ['Round', headers.Round ?? '?'],
    ['White', headers.White ?? '?'],
    ['Black', headers.Black ?? '?'],
    ['Result', result],
  ];
  const startFen = toFen(start);
  if (startFen !== START_FEN) tags.push(['SetUp', '1'], ['FEN', startFen]);

  const tokens: string[] = [];
  let state = start;
  game.history.forEach((undo, i) => {
    if (state.turn === 'w') tokens.push(`${state.fullmoveNumber}.`);
    else if (i === 0) tokens.push(`${state.fullmoveNumber}...`);
    tokens.push(toSan(state, undo.move));
    state = applyMove(state, undo.move);
  });
  tokens.push(result);

  const head = tags.map(([k, v]) => `[${k} "${escapeTag(v)}"]`).join('\n');
  return `${head}\n\n${wrapTokens(tokens, PGN_LINE_WIDTH)}\n`;
}
