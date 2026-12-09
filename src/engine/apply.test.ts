import { describe, expect, it } from 'vitest';
import { START_FEN, applyMove, nameToSquare, parseFen } from '.';

const sq = nameToSquare;

describe('applyMove', () => {
  it('moves the piece, flips the turn and does not mutate the input', () => {
    const s = parseFen(START_FEN);
    const next = applyMove(s, { from: sq('e2'), to: sq('e4') });
    expect(next.board[sq('e4')]).toEqual({ color: 'w', type: 'p' });
    expect(next.board[sq('e2')]).toBeNull();
    expect(next.turn).toBe('b');
    expect(next.halfmoveClock).toBe(0);
    expect(next.fullmoveNumber).toBe(1);
    expect(s.board[sq('e2')]).toEqual({ color: 'w', type: 'p' });
    expect(s.turn).toBe('w');
  });

  it('increments the fullmove number after black moves and counts quiet moves', () => {
    let s = applyMove(parseFen(START_FEN), { from: sq('g1'), to: sq('f3') });
    expect(s.halfmoveClock).toBe(1);
    s = applyMove(s, { from: sq('g8'), to: sq('f6') });
    expect(s.fullmoveNumber).toBe(2);
    expect(s.turn).toBe('w');
  });
});
