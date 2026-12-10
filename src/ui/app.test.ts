// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { parseFen } from '../engine';
import { mountApp } from './app';
import { moveFocus } from './board';
import { GameController } from './controller';
import { nameToSquare } from '../engine';

const sq = (name: string) => document.querySelector<HTMLElement>(`[data-square="${name}"]`);
const press = (el: Element | null, key: string) =>
  el?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
const mount = (fen?: string) => {
  document.body.innerHTML = '<div id="app"></div>';
  const app = document.querySelector<HTMLElement>('#app');
  if (!app) throw new Error('no app');
  mountApp(app, fen ? new GameController(parseFen(fen)) : undefined);
};

describe('keyboard play', () => {
  beforeEach(() => mount());

  it('has exactly one square in the tab order', () => {
    expect(document.querySelectorAll('.square[tabindex="0"]')).toHaveLength(1);
    expect(document.querySelectorAll('.square[tabindex="-1"]')).toHaveLength(63);
  });

  it('moves focus with arrow keys', () => {
    sq('a8')?.focus();
    press(sq('a8'), 'ArrowRight');
    expect(document.activeElement).toBe(sq('b8'));
    press(sq('b8'), 'ArrowDown');
    expect(document.activeElement).toBe(sq('b7'));
    press(sq('b7'), 'ArrowLeft');
    press(sq('a7'), 'ArrowLeft');
    expect(document.activeElement).toBe(sq('a7'));
  });

  it('selects and moves a piece with Enter and Space, keeping focus on the board', () => {
    sq('e2')?.focus();
    press(sq('e2'), 'Enter');
    expect(sq('e2')?.getAttribute('aria-label')).toBe('white pawn on e2, selected');
    expect(sq('e4')?.getAttribute('aria-label')).toBe('empty square e4, legal move');
    expect(document.activeElement).toBe(sq('e2'));
    press(sq('e2'), 'ArrowUp');
    press(sq('e3'), 'ArrowUp');
    press(sq('e4'), ' ');
    expect(sq('e4')?.getAttribute('aria-label')).toBe('white pawn on e4');
    expect(document.activeElement).toBe(sq('e4'));
    expect(document.querySelector('.turn')?.textContent).toBe('Black to move');
  });

  it('Escape clears the selection', () => {
    sq('g1')?.focus();
    press(sq('g1'), 'Enter');
    press(sq('g1'), 'Escape');
    expect(document.querySelector('.selected')).toBeNull();
    expect(document.activeElement).toBe(sq('g1'));
  });

  it('follows screen directions on a flipped board', () => {
    expect(moveFocus(nameToSquare('e4'), 'ArrowUp', true)).toBe(nameToSquare('e3'));
    expect(moveFocus(nameToSquare('e4'), 'ArrowRight', true)).toBe(nameToSquare('d4'));
    expect(moveFocus(nameToSquare('a1'), 'ArrowLeft')).toBeNull();
    expect(moveFocus(nameToSquare('a1'), 'x')).toBeNull();
  });

  it('keeps rank/file labels hidden from screen readers', () => {
    const labels = document.querySelectorAll('.rank-label, .file-label');
    expect(labels.length).toBe(16);
    for (const l of labels) expect(l.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('promotion by keyboard', () => {
  const setup = () => {
    mount('8/4P3/8/8/8/8/8/k6K w - - 0 1');
    sq('e7')?.focus();
    press(sq('e7'), 'Enter');
    press(sq('e7'), 'ArrowUp');
    press(sq('e8'), 'Enter');
  };

  it('moves focus into the picker and Escape returns it to the board', () => {
    setup();
    const first = document.querySelector('.promotion-choice');
    expect(document.activeElement).toBe(first);
    press(first, 'Escape');
    expect(document.querySelector('.promotion')).toBeNull();
    expect(document.activeElement).toBe(sq('e8'));
    expect(sq('e7')?.getAttribute('aria-label')).toContain('selected');
  });

  it('choosing a piece returns focus to the board', () => {
    setup();
    document.querySelector<HTMLElement>('[data-piece="q"]')?.click();
    expect(sq('e8')?.getAttribute('aria-label')).toBe('white queen on e8');
    expect(document.activeElement).toBe(sq('e8'));
  });
});
