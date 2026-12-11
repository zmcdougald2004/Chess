// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { START_FEN, parseFen } from '../engine';
import { renderBoard, renderMoveList, renderPromotionPicker } from './board';

const squares = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLElement>('.square'));
const at = (el: HTMLElement, name: string) =>
  el.querySelector<HTMLElement>('[data-square="' + name + '"]');
const label = (el: HTMLElement, name: string) => at(el, name)?.getAttribute('aria-label');

describe('renderBoard', () => {
  it('hides rank/file labels from assistive tech because every square names itself', () => {
    const board = renderBoard(parseFen(START_FEN).board);
    const labels = board.querySelectorAll('.rank-label, .file-label');
    expect(labels.length).toBe(16);
    for (const l of labels) expect(l.getAttribute('aria-hidden')).toBe('true');
    for (const sq of squares(board)) {
      expect(sq.getAttribute('aria-label')).toContain(sq.dataset.square ?? 'missing');
    }
  });

  it('renders the start position', () => {
    const el = renderBoard(parseFen(START_FEN).board);
    expect(squares(el)).toHaveLength(64);
    expect(el.querySelectorAll('.piece')).toHaveLength(32);
    expect(label(el, 'g1')).toBe('white knight on g1');
    expect(label(el, 'e8')).toBe('black king on e8');
    expect(label(el, 'e4')).toBe('empty square e4');
    expect(at(el, 'e1')?.querySelector('.piece')?.textContent).toBe('♔');
  });

  it('puts a8 first and h1 last, with alternating colours', () => {
    const sq = squares(renderBoard(parseFen(START_FEN).board));
    expect(sq[0]?.dataset.square).toBe('a8');
    expect(sq[63]?.dataset.square).toBe('h1');
    expect(sq[0]?.classList.contains('light')).toBe(true);
    expect(sq[1]?.classList.contains('dark')).toBe(true);
    const a1 = sq.find((s) => s.dataset.square === 'a1');
    expect(a1?.classList.contains('dark')).toBe(true);
  });

  it('shows rank and file labels', () => {
    const el = renderBoard(parseFen(START_FEN).board);
    const text = (sel: string) =>
      Array.from(el.querySelectorAll(sel))
        .map((n) => n.textContent)
        .join('');
    expect(text('.file-label')).toBe('abcdefgh');
    expect(text('.rank-label')).toBe('87654321');
  });

  it('renders another position', () => {
    const el = renderBoard(parseFen('4k3/8/8/8/4P3/8/8/4K2R b K - 0 1').board);
    expect(el.querySelectorAll('.piece')).toHaveLength(4);
    expect(label(el, 'e4')).toBe('white pawn on e4');
    expect(label(el, 'h1')).toBe('white rook on h1');
    expect(label(el, 'e2')).toBe('empty square e2');
  });

  it('marks the selected square and targets', () => {
    const el = renderBoard(parseFen(START_FEN).board, { selected: 12, targets: [20, 28, 52] });
    expect(at(el, 'e2')?.classList.contains('selected')).toBe(true);
    expect(at(el, 'e3')?.classList.contains('target')).toBe(true);
    expect(at(el, 'e4')?.classList.contains('target')).toBe(true);
    expect(at(el, 'e7')?.classList.contains('capture')).toBe(true);
    expect(at(el, 'd4')?.classList.contains('target')).toBe(false);
  });

  it('marks the king in check', () => {
    const el = renderBoard(parseFen(START_FEN).board, { check: 4 });
    expect(at(el, 'e1')?.classList.contains('check')).toBe(true);
    expect(at(el, 'e8')?.classList.contains('check')).toBe(false);
  });
});

describe('renderPromotionPicker', () => {
  it('renders one labelled button per option', () => {
    const el = renderPromotionPicker('w', ['q', 'r', 'b', 'n']);
    const btns = Array.from(el.querySelectorAll<HTMLButtonElement>('button'));
    expect(btns.map((b) => b.dataset.piece)).toEqual(['q', 'r', 'b', 'n']);
    expect(btns[0]?.getAttribute('aria-label')).toBe('Promote to queen');
    expect(btns[0]?.textContent).toBe('♕');
  });
});

describe('flipped board and move list', () => {
  it('renders from the Black side when flipped', () => {
    const el = renderBoard(parseFen(START_FEN).board, { flipped: true });
    const names = squares(el).map((s) => s.dataset.square);
    expect(names[0]).toBe('h1');
    expect(names[63]).toBe('a8');
    expect(el.querySelectorAll('.rank-label')).toHaveLength(8);
    expect(at(el, 'h1')?.querySelector('.rank-label')?.textContent).toBe('1');
    expect(at(el, 'h1')?.querySelector('.file-label')).toBeNull();
    expect(at(el, 'a8')?.querySelector('.file-label')?.textContent).toBe('a');
  });

  it('renders numbered SAN pairs', () => {
    const el = renderMoveList([
      { number: 1, white: 'e4', black: 'e5' },
      { number: 2, black: 'Nc6' },
    ]);
    expect(Array.from(el.querySelectorAll('li')).map((l) => l.textContent)).toEqual([
      '1. e4 e5',
      '2. ... Nc6',
    ]);
  });
});
