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
