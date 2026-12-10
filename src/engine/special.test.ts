import { describe, expect, it } from 'vitest';
import { parseFen, START_FEN, toFen } from './fen';
import { legalMoves } from './check';
import { applyMove } from './apply';
import type { Move } from './moves';
import type { GameState } from './types';
import { nameToSquare, squareToName } from './square';

function names(fen: string, from: string): string[] {
  const src = nameToSquare(from);
  return legalMoves(parseFen(fen))
    .filter((m) => m.from === src)
    .map((m) => squareToName(m.to) + (m.promotion ?? ''))
    .sort();
}

function play(fen: string, from: string, to: string, promotion?: Move['promotion']): string {
  const m = legalMoves(parseFen(fen)).find(
    (x) => x.from === nameToSquare(from) && x.to === nameToSquare(to) && x.promotion === promotion,
  );
  if (!m) throw new Error(`illegal ${from}${to}`);
  return toFen(applyMove(parseFen(fen), m));
}

const BASE = 'r3k2r/8/8/8/8/8/8/R3K2R';

describe('castling', () => {
  it('both sides, both colours', () => {
    expect(names(`${BASE} w KQkq - 0 1`, 'e1')).toEqual(['c1', 'd1', 'd2', 'e2', 'f1', 'f2', 'g1']);
    expect(names(`${BASE} b KQkq - 0 1`, 'e8')).toEqual(['c8', 'd7', 'd8', 'e7', 'f7', 'f8', 'g8']);
  });
  it('respects rights', () => {
    expect(names(`${BASE} w Qkq - 0 1`, 'e1')).not.toContain('g1');
    expect(names(`${BASE} w Kkq - 0 1`, 'e1')).not.toContain('c1');
    expect(names(`${BASE} w - - 0 1`, 'e1')).not.toContain('g1');
  });
  it('blocked by pieces between', () => {
    const fen = 'r3k2r/8/8/8/8/8/8/RN2K1NR w KQkq - 0 1';
    expect(names(fen, 'e1')).not.toContain('c1');
    expect(names(fen, 'e1')).not.toContain('g1');
  });
  it('not while in check', () => {
    const m = names('4r2k/8/8/8/8/8/8/R3K2R w KQ - 0 1', 'e1');
    expect(m).not.toContain('g1');
    expect(m).not.toContain('c1');
  });
  it('not through or onto attacked squares', () => {
    expect(names('5r1k/8/8/8/8/8/8/R3K2R w KQ - 0 1', 'e1')).not.toContain('g1');
    expect(names('6rk/8/8/8/8/8/8/R3K2R w KQ - 0 1', 'e1')).not.toContain('g1');
    expect(names('3r3k/8/8/8/8/8/8/R3K2R w KQ - 0 1', 'e1')).not.toContain('c1');
    expect(names('2r4k/8/8/8/8/8/8/R3K2R w KQ - 0 1', 'e1')).not.toContain('c1');
  });
  it('queenside allowed when only b1 is attacked', () => {
    expect(names('1r5k/8/8/8/8/8/8/R3K2R w KQ - 0 1', 'e1')).toContain('c1');
  });
  it('moves the rook and clears rights', () => {
    expect(play(`${BASE} w KQkq - 0 1`, 'e1', 'g1')).toBe('r3k2r/8/8/8/8/8/8/R4RK1 b kq - 1 1');
    expect(play(`${BASE} w KQkq - 0 1`, 'e1', 'c1')).toBe('r3k2r/8/8/8/8/8/8/2KR3R b kq - 1 1');
    expect(play(`${BASE} b KQkq - 0 1`, 'e8', 'c8')).toBe('2kr3r/8/8/8/8/8/8/R3K2R w KQ - 1 2');
  });
  it('rook move or capture removes the right', () => {
    expect(play(`${BASE} w KQkq - 0 1`, 'h1', 'h2')).toBe('r3k2r/8/8/8/8/8/7R/R3K3 b Qkq - 1 1');
    expect(play('r3k2r/8/8/8/8/8/6b1/R3K2R b KQkq - 0 1', 'g2', 'h1')).toBe(
      'r3k2r/8/8/8/8/8/8/R3K2b w Qkq - 0 2',
    );
    expect(play(`${BASE} w KQkq - 0 1`, 'a1', 'a8')).toBe('R3k2r/8/8/8/8/8/8/4K2R b Kk - 0 1');
  });
  it('king move removes both rights', () => {
    expect(play(`${BASE} w KQkq - 0 1`, 'e1', 'e2')).toBe('r3k2r/8/8/8/8/8/4K3/R6R b kq - 1 1');
  });
});

describe('en passant', () => {
  it('target set after a double push and cleared after any other move', () => {
    const a = play(START_FEN, 'e2', 'e4');
    expect(a).toContain(' e3 ');
    expect(play(a, 'g8', 'f6')).toContain(' - ');
  });
  it('captures and removes the pawn', () => {
    expect(names('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 3', 'e5')).toEqual(['d6', 'e6']);
    expect(play('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 3', 'e5', 'd6')).toBe(
      '4k3/8/3P4/8/8/8/8/4K3 b - - 0 3',
    );
    expect(play('4k3/8/8/8/3pP3/8/8/4K3 b - e3 0 3', 'd4', 'e3')).toBe(
      '4k3/8/8/8/8/4p3/8/4K3 w - - 0 4',
    );
  });
  it('not available without a target', () => {
    expect(names('4k3/8/8/3pP3/8/8/8/4K3 w - - 0 3', 'e5')).toEqual(['e6']);
  });
  it('rejected when it exposes the king', () => {
    expect(names('8/8/8/K2pP2r/8/8/8/4k3 w - d6 0 1', 'e5')).toEqual(['e6']);
  });
});

describe('promotion', () => {
  it('four distinct moves per destination', () => {
    expect(names('7k/4P3/8/8/8/8/8/K7 w - - 0 1', 'e7')).toEqual(['e8b', 'e8n', 'e8q', 'e8r']);
  });
  it('capture-promotions', () => {
    expect(names('3r3k/4P3/8/8/8/8/8/K7 w - - 0 1', 'e7')).toHaveLength(8);
  });
  it('replaces the pawn with the chosen piece', () => {
    expect(play('7k/4P3/8/8/8/8/8/K7 w - - 0 1', 'e7', 'e8', 'n')).toBe(
      '4N2k/8/8/8/8/8/8/K7 b - - 0 1',
    );
    expect(play('7K/8/8/8/8/8/4p3/k7 b - - 0 1', 'e2', 'e1', 'q')).toBe(
      '7K/8/8/8/8/8/8/k3q3 w - - 0 2',
    );
  });
  it('capturing a rook by promotion removes the castling right', () => {
    expect(play('4k2r/6P1/8/8/8/8/8/4K3 w k - 0 1', 'g7', 'h8', 'q')).toContain(' - ');
  });
});

describe('perft', () => {
  function go(s: GameState, d: number): number {
    return d === 0 ? 1 : legalMoves(s).reduce((n, m) => n + go(applyMove(s, m), d - 1), 0);
  }
  const perft = (fen: string, d: number): number => go(parseFen(fen), d);
  it('start position', () => expect(perft(START_FEN, 3)).toBe(8902));
  it('kiwipete', () =>
    expect(perft('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 2)).toBe(
      2039,
    ));
  it('position 3 (en passant pins)', () =>
    expect(perft('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 3)).toBe(2812));
  it('position 4 (promotions)', () =>
    expect(perft('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 2)).toBe(264));
});
