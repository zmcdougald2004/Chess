import { describe, expect, it } from 'vitest';
import { parseFen, START_FEN, toFen } from './fen';
import { nameToSquare, squareToName } from './square';

const EN_PASSANT = 'rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3';

const POSITIONS: Record<string, string> = {
  start: START_FEN,
  'after 1.e4': 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
  kiwipete: 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
  'en passant': EN_PASSANT,
  endgame: '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 12 40',
};

describe('FEN round trip', () => {
  for (const [name, fen] of Object.entries(POSITIONS)) {
    it(name, () => {
      expect(toFen(parseFen(fen))).toBe(fen);
    });
  }
});

describe('parseFen', () => {
  it('parses the start position', () => {
    const s = parseFen(START_FEN);
    expect(s.turn).toBe('w');
    expect(s.board[nameToSquare('e1')]).toEqual({ color: 'w', type: 'k' });
    expect(s.board[nameToSquare('d8')]).toEqual({ color: 'b', type: 'q' });
    expect(s.board[nameToSquare('e4')]).toBeNull();
    expect(s.castling).toEqual({ wK: true, wQ: true, bK: true, bQ: true });
    expect(s.enPassant).toBeNull();
  });

  it('parses en passant square and counters', () => {
    const s = parseFen(EN_PASSANT);
    expect(s.enPassant).toBe(nameToSquare('f6'));
    expect(s.fullmoveNumber).toBe(3);
  });

  const base = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
  const invalid: Record<string, string> = {
    empty: '',
    'too few fields': `${base} w KQkq -`,
    'too few ranks': 'rnbqkbnr/pppppppp/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    'bad piece': 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNX w KQkq - 0 1',
    'rank too long': 'rnbqkbnr/pppppppp/9/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    'rank overflow': 'rnbqkbnrp/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    'rank too short': 'rnbqkbn/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    'bad side': `${base} x KQkq - 0 1`,
    'bad castling': `${base} w KQxq - 0 1`,
    'bad en passant': `${base} w KQkq e4 0 1`,
    'en passant rank 3 with white to move': `${base} w KQkq e3 0 1`,
    'en passant rank 6 with black to move': `${base} b KQkq e6 0 1`,
    'castling without king': 'rnbq1bnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQ1BNR w KQkq - 0 1',
    'white kingside without rook': 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBN1 w K - 0 1',
    'white queenside without rook': 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/1NBQKBNR w Q - 0 1',
    'black kingside without rook': 'rnbqkbn1/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w k - 0 1',
    'black queenside without rook': '1nbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w q - 0 1',
    'castling with king moved': 'rnbqkbnr/pppppppp/8/8/8/8/PPPPKPPP/RNBQ1BNR w K - 0 1',
    'bad halfmove': `${base} w KQkq - -1 1`,
    'bad fullmove': `${base} w KQkq - 0 0`,
    'missing king': 'rnbq1bnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  };
  for (const [name, fen] of Object.entries(invalid)) {
    it(`throws on ${name}`, () => {
      expect(() => parseFen(fen)).toThrow(/Invalid FEN/);
    });
  }
});

describe('square names', () => {
  it('converts both ways', () => {
    expect(squareToName(0)).toBe('a1');
    expect(squareToName(63)).toBe('h8');
    expect(nameToSquare('e4')).toBe(28);
    for (let i = 0; i < 64; i++) expect(nameToSquare(squareToName(i))).toBe(i);
  });

  it('rejects invalid input', () => {
    expect(() => nameToSquare('i1')).toThrow();
    expect(() => nameToSquare('a9')).toThrow();
    expect(() => squareToName(64)).toThrow();
  });
});
