import { START_FEN, legalMoves, nameToSquare, parseFen } from '../engine';
import { DIFFICULTY_DEPTH, findBestMove } from './search';

const sq = nameToSquare;

describe('difficulty levels and tie-breaks', () => {
  it('each level returns a legal move', () => {
    const state = parseFen('r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3');
    for (const depth of Object.values(DIFFICULTY_DEPTH)) {
      const move = findBestMove(state, depth);
      expect(legalMoves(state).some((m) => m.from === move?.from && m.to === move?.to)).toBe(true);
    }
  });

  it('levels have increasing depth', () => {
    expect(DIFFICULTY_DEPTH.easy).toBeLessThan(DIFFICULTY_DEPTH.medium);
    expect(DIFFICULTY_DEPTH.medium).toBeLessThan(DIFFICULTY_DEPTH.hard);
  });

  it('easy walks into a trade that deeper levels avoid', () => {
    // Qxd5 wins a pawn but loses the queen to a recapture; depth 1 cannot see that.
    const state = parseFen('4k3/8/2p1p3/3p4/3Q4/8/8/4K3 w - - 0 1');
    expect(findBestMove(state, DIFFICULTY_DEPTH.easy, () => 0)).toEqual({
      from: sq('d4'),
      to: sq('d5'),
    });
    for (const depth of [DIFFICULTY_DEPTH.medium, DIFFICULTY_DEPTH.hard]) {
      expect(findBestMove(state, depth)).not.toEqual({ from: sq('d4'), to: sq('d5') });
    }
  });

  it('chooses among equal best moves using the rng', () => {
    const state = parseFen(START_FEN);
    const first = findBestMove(state, 2, () => 0);
    const last = findBestMove(state, 2, () => 0.999999);
    expect(first).not.toEqual(last);
    expect(findBestMove(state, 2, () => 0)).toEqual(first);
  });

  it('never randomises away from a unique best move', () => {
    const state = parseFen('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1');
    for (const r of [0, 0.5, 0.999]) {
      expect(findBestMove(state, 2, () => r)).toEqual({ from: sq('a1'), to: sq('a8') });
    }
  });
});
