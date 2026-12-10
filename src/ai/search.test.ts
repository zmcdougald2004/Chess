import { describe, expect, it } from 'vitest';
import { START_FEN, legalMoves, nameToSquare, parseFen, toFen } from '../engine';
import { DIFFICULTY_DEPTH, evaluate, findBestMove } from './search';
import { handleRequest } from './worker';

const sq = nameToSquare;

describe('findBestMove', () => {
  it('returns a legal move from the start position', () => {
    const state = parseFen(START_FEN);
    const move = findBestMove(state, 2);
    expect(move).not.toBeNull();
    expect(legalMoves(state).some((m) => m.from === move?.from && m.to === move?.to)).toBe(true);
  });

  it('takes mate in one', () => {
    // Back-rank mate: Ra1-a8#.
    const state = parseFen('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1');
    for (const depth of [1, 2, 3]) {
      expect(findBestMove(state, depth)).toEqual({ from: sq('a1'), to: sq('a8') });
    }
  });

  it('does not hang the queen', () => {
    // Qxd5 wins a pawn but the pawns on c6 and e6 recapture the queen.
    const state = parseFen('4k3/8/2p1p3/3p4/3Q4/8/8/4K3 w - - 0 1');
    for (const depth of [2, 3]) {
      expect(findBestMove(state, depth)).not.toEqual({ from: sq('d4'), to: sq('d5') });
    }
  });

  it('captures a free queen', () => {
    const state = parseFen('4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1');
    expect(findBestMove(state, 2)).toEqual({ from: sq('d2'), to: sq('d5') });
  });

  it('prefers a trade-free capture over a defended one', () => {
    // Rxd5 would lose the rook to the pawn on c6; Rxa7 wins a free pawn.
    const state = parseFen('4k3/p7/2p5/3p4/8/8/8/R2RK3 w - - 0 1');
    const move = findBestMove(state, 3);
    expect(move).toEqual({ from: sq('a1'), to: sq('a7') });
  });

  it('returns null for checkmate and stalemate', () => {
    expect(findBestMove(parseFen('R5k1/5ppp/8/8/8/8/8/4K3 b - - 0 1'), 3)).toBeNull();
    expect(findBestMove(parseFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'), 3)).toBeNull();
  });

  it('handles a drawn (insufficient material) position', () => {
    const state = parseFen('4k3/8/8/8/8/8/8/4K3 w - - 0 1');
    expect(findBestMove(state, 3)).not.toBeNull();
  });

  it('promotes when it wins material', () => {
    const state = parseFen('8/P5k1/8/8/8/8/8/4K3 w - - 0 1');
    expect(findBestMove(state, 2)).toEqual({ from: sq('a7'), to: sq('a8'), promotion: 'q' });
  });

  it('does not change the input state', () => {
    const state = parseFen(START_FEN);
    findBestMove(state, 2);
    expect(toFen(state)).toBe(START_FEN);
  });
});

describe('quiescence and piece-square evaluation', () => {
  it('without quiescence a depth-1 search grabs a defended pawn; with it, it does not', () => {
    // Qxd5 wins a pawn but cxd5 / exd5 recaptures the queen, which only a capture search sees.
    const state = parseFen('4k3/8/2p1p3/3p4/3Q4/8/8/4K3 w - - 0 1');
    const grab = { from: sq('d4'), to: sq('d5') };
    expect(findBestMove(state, 1, () => 0, false)).toEqual(grab);
    expect(findBestMove(state, 1, () => 0, true)).not.toEqual(grab);
  });

  it('values a centralised knight over a rim knight', () => {
    const centre = parseFen('4k3/8/8/8/3N4/8/8/4K3 w - - 0 1');
    const rim = parseFen('4k3/8/8/8/8/8/8/N3K3 w - - 0 1');
    expect(evaluate(centre, 'w')).toBeGreaterThan(evaluate(rim, 'w'));
  });

  it('is symmetric: a mirrored position scores the same for the other colour', () => {
    const white = parseFen('4k3/8/8/8/3N4/8/4P3/4K3 w - - 0 1');
    const black = parseFen('4k3/4p3/8/3n4/8/8/8/4K3 b - - 0 1');
    expect(evaluate(white, 'w')).toBe(evaluate(black, 'b'));
  });

  it('every difficulty level returns a legal move in a tactical middlegame', () => {
    const state = parseFen('r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 7');
    for (const depth of Object.values(DIFFICULTY_DEPTH)) {
      const move = findBestMove(state, depth);
      expect(legalMoves(state).some((m) => m.from === move?.from && m.to === move?.to)).toBe(true);
    }
  }, 30000);
});

describe('worker handler', () => {
  it('echoes the request id with a move', () => {
    const res = handleRequest({ id: 7, state: parseFen(START_FEN), depth: 1 });
    expect(res.id).toBe(7);
    expect(res.move).not.toBeNull();
  });
});
