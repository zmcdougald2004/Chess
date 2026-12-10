// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { nameToSquare, parseFen } from '../engine';
import { mountApp } from './app';
import { GameController } from './controller';
import type { MoveSound } from './sound';

const sq = (name: string) => document.querySelector<HTMLElement>(`[data-square="${name}"]`);
const click = (el: Element | null) =>
  el?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
const clickButton = (cls: string) => click(document.querySelector(`button.${cls}`));
const playMove = (from: string, to: string) => {
  click(sq(from));
  click(sq(to));
};
const lastMoveSquares = () =>
  [...document.querySelectorAll<HTMLElement>('.square.last-move')]
    .map((e) => e.dataset.square)
    .sort();
const captured = (color: 'w' | 'b') =>
  [...document.querySelectorAll(`.captured-${color} [role="img"]`)].map((e) =>
    e.getAttribute('aria-label'),
  );

let beeps: boolean[] = [];
const sound: MoveSound = { play: (capture) => beeps.push(capture) };

const mount = (fen?: string) => {
  document.body.innerHTML = '<div id="app"></div>';
  const app = document.querySelector<HTMLElement>('#app');
  if (!app) throw new Error('no app');
  mountApp(app, fen ? new GameController(parseFen(fen)) : undefined, sound);
};

beforeEach(() => {
  beeps = [];
  mount();
});

describe('last-move highlight', () => {
  it('is absent at the start, then marks from and to squares', () => {
    expect(lastMoveSquares()).toEqual([]);
    playMove('e2', 'e4');
    expect(lastMoveSquares()).toEqual(['e2', 'e4']);
    playMove('e7', 'e5');
    expect(lastMoveSquares()).toEqual(['e5', 'e7']);
  });

  it('follows Undo and New game', () => {
    playMove('e2', 'e4');
    playMove('e7', 'e5');
    clickButton('undo');
    expect(lastMoveSquares()).toEqual(['e2', 'e4']);
    clickButton('undo');
    expect(lastMoveSquares()).toEqual([]);
    playMove('d2', 'd4');
    clickButton('new-game');
    expect(lastMoveSquares()).toEqual([]);
  });

  it('does not change the square labels', () => {
    playMove('e2', 'e4');
    expect(sq('e4')?.getAttribute('aria-label')).toBe('white pawn on e4');
    expect(sq('e2')?.getAttribute('aria-label')).toBe('empty square e2');
    expect(document.querySelectorAll('.square[tabindex="0"]')).toHaveLength(1);
  });
});

describe('captured pieces', () => {
  it('lists captures per side and updates on Undo and New game', () => {
    playMove('e2', 'e4');
    playMove('d7', 'd5');
    expect(captured('w')).toEqual([]);
    playMove('e4', 'd5');
    expect(captured('w')).toEqual(['black pawn']);
    expect(captured('b')).toEqual([]);
    playMove('d8', 'd5');
    expect(captured('b')).toEqual(['white pawn']);
    clickButton('undo');
    expect(captured('b')).toEqual([]);
    expect(captured('w')).toEqual(['black pawn']);
    clickButton('new-game');
    expect(captured('w')).toEqual([]);
    expect(document.querySelector('.captured-w')?.getAttribute('aria-label')).toBe(
      'Pieces captured by white: none',
    );
  });

  it('counts en passant captures', () => {
    mount('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1');
    playMove('e5', 'd6');
    expect(captured('w')).toEqual(['black pawn']);
  });

  it('orders by value', () => {
    mount('4k3/8/8/8/8/2n5/3p4/3QK3 w - - 0 1');
    playMove('d1', 'd2');
    playMove('e8', 'e7');
    playMove('d2', 'c3');
    expect(captured('w')).toEqual(['black knight', 'black pawn']);
  });

  it('controller derives captures from the engine state', () => {
    const c = new GameController(parseFen('4k3/8/8/8/8/8/4p3/4K3 w - - 0 1'));
    c.click(nameToSquare('e1'));
    c.click(nameToSquare('e2'));
    expect(c.capturedBy('w')).toEqual([{ color: 'b', type: 'p' }]);
    expect(c.lastMoveWasCapture).toBe(true);
  });
});

describe('move sounds', () => {
  it('are off by default and the toggle turns them on and off', () => {
    const toggle = document.querySelector<HTMLElement>('button.sound-toggle');
    expect(toggle?.textContent).toBe('Sound: off');
    expect(toggle?.getAttribute('aria-pressed')).toBe('false');
    playMove('e2', 'e4');
    expect(beeps).toEqual([]);

    click(toggle);
    expect(toggle?.textContent).toBe('Sound: on');
    expect(toggle?.getAttribute('aria-pressed')).toBe('true');
    playMove('d7', 'd5');
    expect(beeps).toEqual([false]);
    playMove('e4', 'd5');
    expect(beeps).toEqual([false, true]);

    click(toggle);
    playMove('d8', 'd5');
    expect(beeps).toEqual([false, true]);
  });

  it('does not beep for selecting a piece', () => {
    clickButton('sound-toggle');
    click(sq('e2'));
    expect(beeps).toEqual([]);
  });
});
