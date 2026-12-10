import { describe, expect, it } from 'vitest';
import { START_FEN, nameToSquare, parseFen } from '../engine';
import { GameController } from './controller';

const sq = nameToSquare;
const fresh = () => new GameController(parseFen(START_FEN));

describe('GameController', () => {
  it('selects an own piece and exposes its legal targets', () => {
    const c = fresh();
    expect(c.click(sq('e2'))).toBe(true);
    expect(c.selected).toBe(sq('e2'));
    expect([...c.targets].sort()).toEqual([sq('e3'), sq('e4')].sort());
  });

  it('ignores clicks on empty squares and opponent pieces with nothing selected', () => {
    const c = fresh();
    expect(c.click(sq('e4'))).toBe(false);
    expect(c.click(sq('e7'))).toBe(false);
    expect(c.selected).toBeNull();
  });

  it('moves when a target is clicked and passes the turn', () => {
    const c = fresh();
    c.click(sq('e2'));
    c.click(sq('e4'));
    expect(c.selected).toBeNull();
    expect(c.state.board[sq('e4')]).toEqual({ color: 'w', type: 'p' });
    expect(c.state.turn).toBe('b');
    expect(c.turnText).toBe('Black to move');
  });

  it('deselects on the same piece or on a non-target square', () => {
    const c = fresh();
    c.click(sq('e2'));
    c.click(sq('e2'));
    expect(c.selected).toBeNull();
    c.click(sq('e2'));
    c.click(sq('a5'));
    expect(c.selected).toBeNull();
    expect(c.state.turn).toBe('w');
  });

  it('switches selection to another own piece', () => {
    const c = fresh();
    c.click(sq('e2'));
    c.click(sq('g1'));
    expect(c.selected).toBe(sq('g1'));
    expect([...c.targets].sort()).toEqual([sq('f3'), sq('h3')].sort());
  });

  it('reports the side to move', () => {
    expect(fresh().turnText).toBe('White to move');
  });

  it('does not select a pinned piece with no legal moves', () => {
    const c = new GameController(parseFen('k3r3/8/8/8/8/8/4N3/4K3 w - - 0 1'));
    expect(c.click(sq('e2'))).toBe(false);
    expect(c.selected).toBeNull();
    expect(c.click(sq('e1'))).toBe(true);
    expect(c.selected).toBe(sq('e1'));
  });

  it('asks for a promotion piece and plays the chosen one', () => {
    const c = new GameController(parseFen('7k/4P3/8/8/8/8/8/K7 w - - 0 1'));
    c.click(sq('e7'));
    expect(c.targets).toEqual([sq('e8')]);
    c.click(sq('e8'));
    expect(c.promotion?.options).toEqual(['q', 'r', 'b', 'n']);
    expect(c.state.board[sq('e7')]).toEqual({ color: 'w', type: 'p' });
    expect(c.choosePromotion('n')).toBe(true);
    expect(c.state.board[sq('e8')]).toEqual({ color: 'w', type: 'n' });
    expect(c.promotion).toBeNull();
    expect(c.state.turn).toBe('b');
  });

  it('cancels the promotion picker on another click', () => {
    const c = new GameController(parseFen('7k/4P3/8/8/8/8/8/K7 w - - 0 1'));
    c.click(sq('e7'));
    c.click(sq('e8'));
    expect(c.click(sq('a1'))).toBe(true);
    expect(c.promotion).toBeNull();
    expect(c.state.board[sq('e7')]).toEqual({ color: 'w', type: 'p' });
  });

  it('highlights the king in check', () => {
    const c = new GameController(parseFen('4k3/8/8/8/8/8/8/K3R3 b - - 0 1'));
    expect(c.checkSquare).toBe(sq('e8'));
    expect(c.turnText).toBe('Black to move (check)');
    expect(fresh().checkSquare).toBeNull();
  });

  it('ends on checkmate and accepts no more moves', () => {
    const c = new GameController(parseFen('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1'));
    expect(c.isOver).toBe(true);
    expect(c.turnText).toBe('Checkmate. White wins');
    expect(c.click(sq('h8'))).toBe(false);
    expect(c.selected).toBeNull();
  });

  it('reports stalemate', () => {
    const c = new GameController(parseFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'));
    expect(c.turnText).toBe('Draw by stalemate');
    expect(c.isOver).toBe(true);
  });

  it('resets to a fresh game, more than once', () => {
    const c = fresh();
    c.click(sq('e2'));
    c.click(sq('e4'));
    c.reset();
    expect(c.state.turn).toBe('w');
    expect(c.state.board[sq('e2')]).toEqual({ color: 'w', type: 'p' });
    expect(c.selected).toBeNull();
    c.click(sq('e2'));
    c.click(sq('e4'));
    c.reset();
    expect(c.state.board[sq('e4')]).toBeNull();
  });

  it('plays castling from the king click', () => {
    const c = new GameController(parseFen('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1'));
    c.click(sq('e1'));
    c.click(sq('g1'));
    expect(c.state.board[sq('f1')]).toEqual({ color: 'w', type: 'r' });
  });
});
