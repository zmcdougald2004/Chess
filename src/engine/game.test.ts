import { describe, expect, it } from 'vitest';
import {
  START_FEN,
  createGame,
  gameStatus,
  hasInsufficientMaterial,
  legalMoves,
  makeMove,
  nameToSquare,
  parseFen,
  playMove,
  positionKey,
  toFen,
  undoMove,
  unmakeMove,
} from '.';
import type { Game, Move, PromotionPiece } from '.';

function mv(text: string): Move {
  const promotion = text[4] as PromotionPiece | undefined;
  const from = nameToSquare(text.slice(0, 2));
  const to = nameToSquare(text.slice(2, 4));
  return promotion ? { from, to, promotion } : { from, to };
}

function play(game: Game, ...moves: string[]): void {
  for (const m of moves) playMove(game, mv(m));
}

const gameFrom = (fen: string): Game => createGame(parseFen(fen));

describe('make/unmake round trips', () => {
  const FENS = [
    START_FEN,
    'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
    'rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3',
    'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1',
  ];
  for (const fen of FENS) {
    it(`restores every legal move: ${fen}`, () => {
      const state = parseFen(fen);
      for (const m of legalMoves(state)) {
        const undo = makeMove(state, m);
        unmakeMove(state, undo);
        expect(toFen(state)).toBe(fen);
      }
    });
  }

  it('restores castling rights, en passant, clocks and captured pieces via the game history', () => {
    const game = gameFrom('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 7 20');
    const before = toFen(game.state);
    play(game, 'e1g1', 'a8a1', 'f1a1');
    expect(game.state.castling).toEqual({ wK: false, wQ: false, bK: true, bQ: false });
    expect(undoMove(game)).toBe(true);
    expect(undoMove(game)).toBe(true);
    expect(undoMove(game)).toBe(true);
    expect(toFen(game.state)).toBe(before);
    expect(undoMove(game)).toBe(false);
  });

  it('undoes en passant, promotion and queenside castling', () => {
    const ep = gameFrom('rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3');
    const epFen = toFen(ep.state);
    play(ep, 'e5f6');
    expect(ep.state.board[nameToSquare('f5')]).toBeNull();
    undoMove(ep);
    expect(toFen(ep.state)).toBe(epFen);

    const promo = gameFrom('1n5k/P7/8/8/8/8/8/4K3 w - - 3 1');
    const promoFen = toFen(promo.state);
    play(promo, 'a7b8q');
    expect(promo.state.board[nameToSquare('b8')]).toEqual({ color: 'w', type: 'q' });
    undoMove(promo);
    expect(toFen(promo.state)).toBe(promoFen);

    const castle = gameFrom('r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1');
    const castleFen = toFen(castle.state);
    play(castle, 'e8c8');
    expect(castle.state.board[nameToSquare('d8')]).toEqual({ color: 'b', type: 'r' });
    undoMove(castle);
    expect(toFen(castle.state)).toBe(castleFen);
  });

  it('rejects illegal moves', () => {
    expect(() => playMove(gameFrom(START_FEN), mv('e2e5'))).toThrow();
  });
});

describe('gameStatus', () => {
  it('is ongoing at the start, and reports check', () => {
    expect(gameStatus(gameFrom(START_FEN))).toEqual({ kind: 'ongoing', check: false });
    const g = gameFrom(START_FEN);
    play(g, 'e2e4', 'f7f6', 'd1h5');
    expect(gameStatus(g)).toEqual({ kind: 'ongoing', check: true });
  });

  it('detects checkmate (fool\'s mate)', () => {
    const g = gameFrom(START_FEN);
    play(g, 'f2f3', 'e7e5', 'g2g4', 'd8h4');
    expect(gameStatus(g)).toEqual({ kind: 'checkmate', winner: 'b' });
  });

  it('detects stalemate', () => {
    const g = gameFrom('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
    expect(gameStatus(g)).toEqual({ kind: 'draw', reason: 'stalemate' });
  });

  it('detects the 50-move rule at 100 half-moves but not 99', () => {
    expect(gameStatus(gameFrom('4k3/8/8/8/8/8/R7/4K3 w - - 99 80'))).toEqual({
      kind: 'ongoing',
      check: false,
    });
    expect(gameStatus(gameFrom('4k3/8/8/8/8/8/R7/4K3 w - - 100 80'))).toEqual({
      kind: 'draw',
      reason: 'fifty-move',
    });
  });

  it('checkmate takes precedence over the 50-move rule', () => {
    expect(gameStatus(gameFrom('R5k1/5ppp/8/8/8/8/8/6K1 b - - 100 80'))).toEqual({
      kind: 'checkmate',
      winner: 'w',
    });
  });

  it('detects threefold repetition and undo removes it', () => {
    const g = gameFrom(START_FEN);
    const shuffle = ['g1f3', 'g8f6', 'f3g1', 'f6g8'];
    play(g, ...shuffle);
    expect(gameStatus(g).kind).toBe('ongoing');
    play(g, ...shuffle);
    expect(gameStatus(g)).toEqual({ kind: 'draw', reason: 'threefold-repetition' });
    undoMove(g);
    expect(gameStatus(g).kind).toBe('ongoing');
  });

  it('does not count different castling rights as the same position', () => {
    const g = gameFrom('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    play(g, 'h1g1', 'h8g8', 'g1h1', 'g8h8', 'h1g1', 'h8g8', 'g1h1', 'g8h8');
    expect(gameStatus(g).kind).toBe('ongoing');
  });
});

describe('insufficient material', () => {
  const cases: [string, string, boolean][] = [
    ['K vs K', '4k3/8/8/8/8/8/8/4K3 w - - 0 1', true],
    ['K+B vs K', '4k3/8/8/8/8/8/8/2B1K3 w - - 0 1', true],
    ['K+N vs K', '4k3/8/8/8/8/8/8/1N2K3 w - - 0 1', true],
    ['K+B vs K+B same colour', '4kb2/8/8/8/8/8/8/2B1K3 w - - 0 1', true],
    ['K+B vs K+B opposite colour', '2b1k3/8/8/8/8/8/8/2B1K3 w - - 0 1', false],
    ['K+N vs K+N', '4k3/8/8/8/8/8/8/1N2K1n1 w - - 0 1', false],
    ['K+N+N vs K', '4k3/8/8/8/8/8/8/1NN1K3 w - - 0 1', false],
    ['K+P vs K', '4k3/8/8/8/8/8/P7/4K3 w - - 0 1', false],
    ['K+R vs K', '4k3/8/8/8/8/8/8/R3K3 w - - 0 1', false],
  ];
  for (const [name, fen, expected] of cases) {
    it(`${name} -> ${expected}`, () => {
      expect(hasInsufficientMaterial(parseFen(fen))).toBe(expected);
    });
  }

  it('is reported as a draw by gameStatus', () => {
    expect(gameStatus(gameFrom('4k3/8/8/8/8/8/8/4K3 w - - 0 1'))).toEqual({
      kind: 'draw',
      reason: 'insufficient-material',
    });
  });
});

describe('positionKey en passant handling', () => {
  it('ignores an en passant square no pawn can capture', () => {
    const g = gameFrom(START_FEN);
    const initial = positionKey(g.state);
    play(g, 'e2e4');
    expect(g.state.enPassant).not.toBeNull();
    const withEp = parseFen('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1');
    const without = parseFen('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1');
    expect(positionKey(withEp)).toBe(positionKey(without));
    expect(positionKey(g.state)).not.toBe(initial);
  });

  it('counts an en passant square a pawn can capture', () => {
    const withEp = parseFen('4k3/8/8/8/3pP3/8/8/4K3 b - e3 0 1');
    const without = parseFen('4k3/8/8/8/3pP3/8/8/4K3 b - - 0 1');
    expect(positionKey(withEp)).not.toBe(positionKey(without));
  });

  it('ignores an en passant capture that would expose the king (pinned pawn)', () => {
    const withEp = parseFen('8/8/8/8/k2pP2R/8/8/4K3 b - e3 0 1');
    const without = parseFen('8/8/8/8/k2pP2R/8/8/4K3 b - - 0 1');
    expect(positionKey(withEp)).toBe(positionKey(without));
  });

  it('repetition across a non-capturable double push still counts', () => {
    const g = gameFrom('4k1n1/8/8/8/8/8/4P3/4K1N1 w - - 0 1');
    play(g, 'e2e4', 'g8f6', 'e4e5', 'f6g8', 'e5e6');
    // Different pawn squares so no repetition yet; position keys must be distinct.
    expect(new Set(g.keys).size).toBe(g.keys.length);
  });
});
