import { describe, expect, it } from 'vitest';
import { parseFen, START_FEN } from './fen';
import { generateMoves } from './moves';
import { nameToSquare, squareToName } from './square';

/** Destination square names for moves from `from`, sorted. */
function targets(fen: string, from: string): string[] {
  const src = nameToSquare(from);
  return generateMoves(parseFen(fen))
    .filter((m) => m.from === src)
    .map((m) => squareToName(m.to))
    .sort();
}

describe('generateMoves', () => {
  it('gives 20 moves for white at the start, and 20 for black', () => {
    expect(generateMoves(parseFen(START_FEN))).toHaveLength(20);
    const black = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1';
    expect(generateMoves(parseFen(black))).toHaveLength(20);
  });

  it('only generates moves for the side to move', () => {
    const state = parseFen(START_FEN);
    const moves = generateMoves(state);
    expect(moves.every((m) => state.board[m.from]?.color === 'w')).toBe(true);
  });

  describe('pawn', () => {
    it('single and double push from the start rank', () => {
      expect(targets(START_FEN, 'e2')).toEqual(['e3', 'e4']);
    });
    it('no double push off the start rank', () => {
      expect(targets('4k3/8/8/8/8/4P3/8/4K3 w - - 0 1', 'e3')).toEqual(['e4']);
    });
    it('blocked directly ahead: no pushes', () => {
      expect(targets('4k3/8/8/8/8/4p3/4P3/4K3 w - - 0 1', 'e2')).toEqual([]);
    });
    it('blocked two ahead: single push only', () => {
      expect(targets('4k3/8/8/8/4p3/8/4P3/4K3 w - - 0 1', 'e2')).toEqual(['e3']);
    });
    it('captures diagonally, only enemies', () => {
      const fen = '4k3/8/8/3p1P2/4P3/8/8/4K3 w - - 0 1';
      expect(targets(fen, 'e4')).toEqual(['d5', 'e5']);
      expect(targets(fen, 'f5')).toEqual(['f6']);
    });
    it('cannot capture straight ahead', () => {
      expect(targets('4k3/8/8/4p3/4P3/8/8/4K3 w - - 0 1', 'e4')).toEqual([]);
    });
    it('black pawns move down the board', () => {
      expect(targets('4k3/4p3/3P4/8/8/8/8/4K3 b - - 0 1', 'e7')).toEqual(['d6', 'e5', 'e6']);
    });
    it('edge file pawns do not wrap around', () => {
      expect(targets('4k3/8/8/1p6/P7/8/8/4K3 w - - 0 1', 'a4')).toEqual(['a5', 'b5']);
    });
  });

  describe('knight', () => {
    it('has 8 moves in the centre', () => {
      expect(targets('4k3/8/8/8/3N4/8/8/4K3 w - - 0 1', 'd4')).toEqual([
        'b3', 'b5', 'c2', 'c6', 'e2', 'e6', 'f3', 'f5',
      ]);
    });
    it('does not wrap in the corner', () => {
      expect(targets('4k3/8/8/8/8/8/8/N3K3 w - - 0 1', 'a1')).toEqual(['b3', 'c2']);
    });
    it('jumps over pieces but not onto friends', () => {
      expect(targets(START_FEN, 'b1')).toEqual(['a3', 'c3']);
    });
  });

  describe('bishop', () => {
    it('slides diagonally to the edges', () => {
      expect(targets('4k3/8/8/8/3B4/8/8/4K3 w - - 0 1', 'd4')).toEqual([
        'a1', 'a7', 'b2', 'b6', 'c3', 'c5', 'e3', 'e5', 'f2', 'f6', 'g1', 'g7', 'h8',
      ]);
    });
    it('stops at friends, captures enemies', () => {
      // friend on b2, enemy on f6
      expect(targets('4k3/8/5p2/8/3B4/8/1P6/4K3 w - - 0 1', 'd4')).toEqual([
        'a7', 'b6', 'c3', 'c5', 'e3', 'e5', 'f2', 'f6', 'g1',
      ]);
    });
  });

  describe('rook', () => {
    it('slides orthogonally', () => {
      expect(targets('4k3/8/8/8/3R4/8/8/4K3 w - - 0 1', 'd4')).toHaveLength(14);
    });
    it('stops at friends, captures enemies', () => {
      // friend on d2, enemy on g4
      expect(targets('4k3/8/8/8/3R2p1/8/3P4/4K3 w - - 0 1', 'd4')).toEqual([
        'a4', 'b4', 'c4', 'd3', 'd5', 'd6', 'd7', 'd8', 'e4', 'f4', 'g4',
      ]);
    });
  });

  describe('queen', () => {
    it('has 27 moves on an empty board centre', () => {
      expect(targets('4k3/8/8/8/3Q4/8/8/4K3 w - - 0 1', 'd4')).toHaveLength(27);
    });
    it('is blocked in at the start', () => {
      expect(targets(START_FEN, 'd1')).toEqual([]);
    });
  });

  describe('king', () => {
    it('has 8 single steps in the centre', () => {
      expect(targets('7k/8/8/8/3K4/8/8/8 w - - 0 1', 'd4')).toEqual([
        'c3', 'c4', 'c5', 'd3', 'd5', 'e3', 'e4', 'e5',
      ]);
    });
    it('has 3 moves in the corner and can capture', () => {
      expect(targets('7k/8/8/8/8/8/1p6/K7 w - - 0 1', 'a1')).toEqual(['a2', 'b1', 'b2']);
    });
    it('no castling yet', () => {
      expect(targets('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'e1')).toEqual([
        'd1', 'd2', 'e2', 'f1', 'f2',
      ]);
    });
  });
});
