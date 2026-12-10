import { describe, expect, it } from 'vitest';
import {
  START_FEN,
  createGame,
  legalMoves,
  nameToSquare,
  parseFen,
  parseSan,
  playMove,
  toPgn,
  toSan,
} from '.';
import type { Game, Move, PromotionPiece } from '.';

function mv(text: string): Move {
  const promotion = text[4] as PromotionPiece | undefined;
  const from = nameToSquare(text.slice(0, 2));
  const to = nameToSquare(text.slice(2, 4));
  return promotion ? { from, to, promotion } : { from, to };
}

function san(fen: string, move: string): string {
  return toSan(parseFen(fen), mv(move));
}

function play(game: Game, moves: string): void {
  for (const m of moves.split(' ')) playMove(game, mv(m));
}

describe('toSan', () => {
  it('handles pawn pushes, piece moves and captures', () => {
    expect(san(START_FEN, 'e2e4')).toBe('e4');
    expect(san(START_FEN, 'g1f3')).toBe('Nf3');
    expect(san('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', 'e4d5')).toBe('exd5');
    expect(san('4k3/8/8/3q4/8/8/8/3QK3 w - - 0 1', 'd1d5')).toBe('Qxd5');
  });

  it('handles en passant', () => {
    expect(san('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', 'e5d6')).toBe('exd6');
  });

  it('disambiguates knights by file, rank, or both', () => {
    expect(san('4k3/8/8/8/8/8/8/1N2KN2 w - - 0 1', 'b1d2')).toBe('Nbd2');
    expect(san('4k3/8/8/8/8/8/8/1N2KN2 w - - 0 1', 'f1d2')).toBe('Nfd2');
    expect(san('4k3/8/8/8/8/2N5/8/2N1K3 w - - 0 1', 'c1e2')).toBe('N1e2');
    expect(san('4k3/8/8/8/8/2N5/8/2N1K3 w - - 0 1', 'c3d5')).toBe('Nd5');
    const fen = '4k3/8/N7/8/8/8/N1N5/4K3 w - - 0 1';
    expect(san(fen, 'a2b4')).toBe('Na2b4');
    expect(san(fen, 'c2b4')).toBe('Ncb4');
    expect(san(fen, 'a6b4')).toBe('N6b4');
  });

  it('disambiguates rooks', () => {
    expect(san('4k3/8/8/8/8/8/4K3/R6R w - - 0 1', 'a1d1')).toBe('Rad1');
    expect(san('4k3/8/8/8/8/8/4K3/R6R w - - 0 1', 'h1d1')).toBe('Rhd1');
    expect(san('R7/8/7k/8/8/8/8/R3K3 w - - 0 1', 'a1a4')).toBe('R1a4');
  });

  it('does not disambiguate against a pinned piece', () => {
    // The knight on c3 is pinned to the king on c1 by the rook on c8.
    expect(san('2r1k3/8/8/8/8/2N5/8/2K3N1 w - - 0 1', 'g1e2')).toBe('Ne2');
  });

  it('handles promotion, with capture and check', () => {
    expect(san('8/4P3/8/8/8/8/k7/4K3 w - - 0 1', 'e7e8q')).toBe('e8=Q');
    expect(san('3r4/4P3/8/8/8/8/k7/4K3 w - - 0 1', 'e7d8n')).toBe('exd8=N');
    expect(san('7k/4P3/8/8/8/8/8/4K3 w - - 0 1', 'e7e8q')).toBe('e8=Q+');
  });

  it('handles castling', () => {
    const fen = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
    expect(san(fen, 'e1g1')).toBe('O-O');
    expect(san(fen, 'e1c1')).toBe('O-O-O');
    expect(san('r3k2r/8/8/8/8/8/8/3K4 b kq - 0 1', 'e8c8')).toBe('O-O-O+');
  });

  it('appends + for check and # for checkmate', () => {
    expect(san('4k3/8/8/8/8/8/4R3/4K3 w - - 0 1', 'e2e7')).toBe('Re7+');
    expect(san('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1', 'a1a8')).toBe('Ra8#');
  });

  it('throws on illegal moves', () => {
    expect(() => san(START_FEN, 'e2e5')).toThrow();
  });
});

describe('parseSan', () => {
  it('round-trips every legal move', () => {
    const fens = [
      START_FEN,
      'r3k2r/pPp2ppp/8/3pP3/8/8/PPPP1PPP/R3K2R w KQkq d6 0 1',
      '4k3/8/N7/8/8/8/N1N5/4K3 w - - 0 1',
    ];
    for (const fen of fens) {
      const state = parseFen(fen);
      for (const m of legalMoves(state)) {
        expect(parseSan(state, toSan(state, m))).toEqual(m);
      }
    }
  });

  it('accepts missing suffixes and returns null for bad input', () => {
    const state = parseFen(START_FEN);
    expect(parseSan(state, 'Nf3+')).toEqual(mv('g1f3'));
    expect(parseSan(state, 'Nf6')).toBeNull();
    expect(parseSan(state, 'garbage')).toBeNull();
  });
});

describe('toPgn', () => {
  it("exports Fool's mate", () => {
    const game = createGame(parseFen(START_FEN));
    play(game, 'f2f3 e7e5 g2g4 d8h4');
    expect(toPgn(game, { White: 'A', Black: 'B', Date: '2024.01.02' })).toBe(
      [
        '[Event "?"]',
        '[Site "?"]',
        '[Date "2024.01.02"]',
        '[Round "?"]',
        '[White "A"]',
        '[Black "B"]',
        '[Result "0-1"]',
        '',
        '1. f3 e5 2. g4 Qh4# 0-1',
        '',
      ].join('\n'),
    );
  });

  it('exports castling and promotion, with an ongoing result', () => {
    const game = createGame(parseFen('r3k2r/1P6/8/8/8/8/8/R3K2R w KQkq - 0 1'));
    play(game, 'e1c1 e8g8 b7a8q');
    const pgn = toPgn(game);
    expect(pgn).toContain('[SetUp "1"]');
    expect(pgn).toContain('[FEN "r3k2r/1P6/8/8/8/8/8/R3K2R w KQkq - 0 1"]');
    expect(pgn).toContain('[Result "*"]');
    expect(pgn.trimEnd().split('\n').pop()).toBe('1. O-O-O O-O 2. bxa8=Q *');
  });

  it('starts black-to-move games with an ellipsis and does not alter the game', () => {
    const game = createGame(parseFen('4k3/8/8/8/8/8/8/4K3 b - - 0 7'));
    play(game, 'e8e7');
    const before = game.state.board.slice();
    expect(toPgn(game)).toContain('7... Ke7');
    expect(game.state.board).toEqual(before);
  });

  it('exports draws as 1/2-1/2 and lets the Result header be overridden', () => {
    const game = createGame(parseFen('k7/8/1K6/8/6Q1/8/8/8 w - - 0 1'));
    play(game, 'g4f4');
    expect(toPgn(game)).toContain('[Result "1/2-1/2"]');
    expect(toPgn(game, { Result: '*' })).toContain('[Result "*"]');
  });

  it('wraps movetext at 80 columns without splitting tokens', () => {
    const game = createGame(parseFen(START_FEN));
    play(game, 'g1f3 g8f6 f3g1 f6g8 '.repeat(6).trim());
    const movetext = toPgn(game).split('\n\n')[1] ?? '';
    const lines = movetext.trimEnd().split('\n');
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(line.length).toBeLessThanOrEqual(80);
    const joined = lines.join(' ');
    expect(joined.startsWith('1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3')).toBe(true);
    expect(joined.endsWith(' 1/2-1/2')).toBe(true);
  });
});
