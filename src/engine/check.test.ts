import { describe, expect, it } from 'vitest';
import { parseFen, START_FEN } from './fen';
import { isInCheck, isSquareAttacked, kingSquare, legalMoves } from './check';
import { nameToSquare, squareToName } from './square';

function legalFrom(fen: string, from: string): string[] {
  const src = nameToSquare(from);
  return legalMoves(parseFen(fen))
    .filter((m) => m.from === src)
    .map((m) => squareToName(m.to))
    .sort();
}

describe('isSquareAttacked / isInCheck', () => {
  it('start position: no check, 20 legal moves', () => {
    const s = parseFen(START_FEN);
    expect(isInCheck(s, 'w')).toBe(false);
    expect(isInCheck(s, 'b')).toBe(false);
    expect(legalMoves(s)).toHaveLength(20);
  });
  it.each([
    ['rook', '4r2k/8/8/8/8/8/8/4K3 w - - 0 1'],
    ['bishop', '7k/8/8/8/8/2b5/8/4K3 w - - 0 1'],
    ['queen', '4q2k/8/8/8/8/8/8/4K3 w - - 0 1'],
    ['knight', '7k/8/8/8/8/3n4/8/4K3 w - - 0 1'],
    ['pawn', '7k/8/8/8/8/8/3p4/4K3 w - - 0 1'],
  ])('detects check by %s', (_name, fen) => {
    expect(isInCheck(parseFen(fen), 'w')).toBe(true);
  });
  it('detects check against black', () => {
    expect(isInCheck(parseFen('4k3/8/8/8/8/8/8/4RK2 b - - 0 1'), 'b')).toBe(true);
    expect(isInCheck(parseFen('4k3/3P4/8/8/8/8/8/4K3 b - - 0 1'), 'b')).toBe(true);
  });
  it('blocked ray gives no check', () => {
    expect(isInCheck(parseFen('4r2k/8/8/8/4P3/8/8/4K3 w - - 0 1'), 'w')).toBe(false);
  });
  it('pawns attack diagonally forward only', () => {
    const b = parseFen('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1').board;
    expect(isSquareAttacked(b, nameToSquare('d3'), 'w')).toBe(true);
    expect(isSquareAttacked(b, nameToSquare('e3'), 'w')).toBe(false);
    expect(isSquareAttacked(b, nameToSquare('c3'), 'w')).toBe(false);
  });

  it('kings attack all adjacent squares', () => {
    const b = parseFen('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1').board;
    expect(isSquareAttacked(b, nameToSquare('d1'), 'w')).toBe(true);
    expect(isSquareAttacked(b, nameToSquare('d2'), 'w')).toBe(true);
    expect(isSquareAttacked(b, nameToSquare('f1'), 'w')).toBe(true);
  });
});

describe('legalMoves', () => {
  it('pinned rook may only move along the pin line', () => {
    expect(legalFrom('4r2k/8/8/8/8/8/4R3/4K3 w - - 0 1', 'e2')).toEqual([
      'e3',
      'e4',
      'e5',
      'e6',
      'e7',
      'e8',
    ]);
  });
  it('pinned knight cannot move', () => {
    expect(legalFrom('4r2k/8/8/8/8/8/4N3/4K3 w - - 0 1', 'e2')).toEqual([]);
  });
  it('pinned bishop moves along its diagonal pin only', () => {
    expect(legalFrom('7k/8/8/7b/8/8/4B3/3K4 w - - 0 1', 'e2')).toEqual(['f3', 'g4', 'h5']);
  });
  it('king cannot step onto attacked squares', () => {
    expect(legalFrom('3r3k/8/8/8/8/8/8/4K3 w - - 0 1', 'e1')).toEqual(['e2', 'f1', 'f2']);
  });
  it('king cannot capture a protected piece', () => {
    expect(legalFrom('7k/8/8/7b/8/8/4r3/4K3 w - - 0 1', 'e1')).toEqual(['d1', 'f1']);
  });
  it('discovered check: a pinned piece cannot leave the line', () => {
    expect(legalFrom('4k3/8/8/4b3/8/8/8/4RK2 b - - 0 1', 'e5')).toEqual([]);
  });
  it('an unpinned piece moves freely', () => {
    expect(legalFrom('7k/8/8/4N3/8/8/8/4K3 w - - 0 1', 'e5')).toHaveLength(8);
  });
  it('single check: capture the checker or move the king', () => {
    const moves = legalMoves(parseFen('6k1/8/8/8/8/2B5/8/4r1K1 w - - 0 1'))
      .map((m) => squareToName(m.from) + squareToName(m.to))
      .sort();
    expect(moves).toEqual(['c3e1', 'g1f2', 'g1g2', 'g1h2']);
  });
  it('blocking the check', () => {
    expect(legalFrom('4r2k/8/8/8/8/8/R7/4K3 w - - 0 1', 'a2')).toEqual(['e2']);
  });
  it('capturing the checker', () => {
    expect(legalFrom('7k/8/8/8/8/4q3/2N5/4K3 w - - 0 1', 'c2')).toEqual(['e3']);
  });
  it('double check: only the king can move', () => {
    const state = parseFen('4r2k/8/8/8/1b6/8/8/R3K3 w - - 0 1');
    expect(isInCheck(state, 'w')).toBe(true);
    const moves = legalMoves(state);
    expect(moves.length).toBeGreaterThan(0);
    expect(moves.every((m) => m.from === nameToSquare('e1'))).toBe(true);
  });
  it('checkmate (back rank) has no legal moves', () => {
    const s = parseFen('6k1/8/8/8/8/8/5PPP/r5K1 w - - 0 1');
    expect(isInCheck(s, 'w')).toBe(true);
    expect(legalMoves(s)).toHaveLength(0);
  });
  it('stalemate has no legal moves and no check', () => {
    const s = parseFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
    expect(isInCheck(s, 'b')).toBe(false);
    expect(legalMoves(s)).toHaveLength(0);
  });
});

describe('kingSquare', () => {
  it('finds each king, or null when absent', () => {
    const { board } = parseFen(START_FEN);
    expect(kingSquare(board, 'w')).toBe(nameToSquare('e1'));
    expect(kingSquare(board, 'b')).toBe(nameToSquare('e8'));
    expect(kingSquare(new Array(64).fill(null), 'w')).toBeNull();
  });
});
