// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const click = (selector: string): void => {
  document.querySelector<HTMLElement>(selector)?.click();
};
const move = (from: string, to: string): void => {
  click('[data-square="' + from + '"]');
  click('[data-square="' + to + '"]');
};
const turnText = (): string | null | undefined =>
  document.querySelector('[aria-live]')?.textContent;
const firstSquare = (): string | undefined =>
  document.querySelector<HTMLElement>('.square')?.dataset.square;

describe('main.ts wiring', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
    document.head.innerHTML = '';
    localStorage.clear();
    vi.resetModules();
  });

  it('plays, shows SAN, undoes, flips and starts a new game', async () => {
    await import('./main');
    expect(turnText()).toBe('White to move');
    expect(document.querySelector<HTMLButtonElement>('.undo')?.disabled).toBe(true);
    move('e2', 'e4');
    expect(turnText()).toBe('Black to move');
    expect(document.querySelector('.move-list')?.textContent).toBe('1. e4');

    click('.undo');
    expect(turnText()).toBe('White to move');
    expect(document.querySelector('.move-list li')).toBeNull();

    expect(firstSquare()).toBe('a8');
    click('.flip');
    expect(firstSquare()).toBe('h1');
    click('.flip');
    expect(firstSquare()).toBe('a8');

    move('e2', 'e4');
    click('.new-game');
    expect(turnText()).toBe('White to move');
    expect(document.querySelector('.move-list li')).toBeNull();
  });

  it('moves a piece by dragging', async () => {
    await import('./main');
    const at = (name: string): HTMLElement => {
      const el = document.querySelector<HTMLElement>(`[data-square="${name}"]`);
      if (!el) throw new Error(name);
      return el;
    };
    const original = document.elementFromPoint;
    document.elementFromPoint = () => at('e4');
    const fire = (target: Element, type: string, x: number): void => {
      const e = new MouseEvent(type, { bubbles: true, clientX: x, clientY: x });
      Object.defineProperty(e, 'pointerId', { value: 1 });
      target.dispatchEvent(e);
    };
    const board = document.querySelector('.board');
    const piece = at('e2').querySelector('.piece');
    if (!board || !piece) throw new Error('no board');
    fire(piece, 'pointerdown', 0);
    fire(board, 'pointermove', 40);
    fire(document.querySelector('.board') as Element, 'pointerup', 40);
    document.elementFromPoint = original;
    expect(turnText()).toBe('Black to move');
    expect(document.querySelector('.move-list')?.textContent).toBe('1. e4');
  });

  it('handles the delegated promotion picker', async () => {
    await import('./main');
    const line: [string, string][] = [
      ['h2', 'h4'],
      ['g7', 'g5'],
      ['h4', 'g5'],
      ['h7', 'h6'],
      ['g5', 'h6'],
      ['f8', 'g7'],
      ['h6', 'g7'],
      ['g8', 'f6'],
    ];
    for (const [a, b] of line) move(a, b);
    move('g7', 'h8');
    expect(document.querySelector('.promotion')).not.toBeNull();
    click('[data-piece="n"]');
    expect(document.querySelector('.promotion')).toBeNull();
    expect(document.querySelector('[data-square="h8"] .piece')?.textContent).toBe('♘');
    expect(document.querySelector('.move-list')?.textContent).toContain('gxh8=N');
  });
});
