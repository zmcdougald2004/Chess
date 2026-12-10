// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { START_FEN, parseFen } from '../engine';
import { SAVE_KEY, mountApp } from './app';
import { GameController } from './controller';

const click = (selector: string): void => {
  document.querySelector<HTMLElement>(selector)?.click();
};
const move = (from: string, to: string): void => {
  click(`[data-square="${from}"]`);
  click(`[data-square="${to}"]`);
};
const mount = (clipboard?: { writeText: (t: string) => Promise<void> }): void => {
  document.body.innerHTML = '<div id="app"></div>';
  const app = document.querySelector<HTMLElement>('#app');
  if (!app) throw new Error('no app');
  mountApp(app, new GameController(parseFen(START_FEN)), undefined, {
    storage: localStorage,
    clipboard,
  });
};
const moveText = (): string | null | undefined => document.querySelector('.move-list')?.textContent;

describe('saving the game', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('round-trips moves through localStorage', () => {
    mount();
    move('e2', 'e4');
    move('e7', 'e5');
    expect(localStorage.getItem(SAVE_KEY)).not.toBeNull();
    mount();
    expect(moveText()).toBe('1. e4 e5');
    expect(document.querySelector('.turn')?.textContent).toBe('White to move');
  });

  it('keeps the saved game after undo and clears it on New game', () => {
    mount();
    move('e2', 'e4');
    move('e7', 'e5');
    click('.undo');
    mount();
    expect(moveText()).toBe('1. e4');
    click('.new-game');
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
    mount();
    expect(document.querySelector('.move-list li')).toBeNull();
  });

  it.each([
    ['not json', '{oops'],
    ['wrong shape', '{"a":1}'],
    ['bad entries', '[{"from":"e2","to":"e4"}]'],
    ['illegal move', '[{"from":12,"to":44}]'],
    ['bad promotion', '[{"from":1,"to":2,"promotion":"k"}]'],
  ])('falls back to a fresh game on corrupt data (%s)', (_name, raw) => {
    localStorage.setItem(SAVE_KEY, raw);
    mount();
    expect(document.querySelector('.turn')?.textContent).toBe('White to move');
    expect(document.querySelector('.move-list li')).toBeNull();
    move('e2', 'e4');
    expect(moveText()).toBe('1. e4');
  });

  it('works when storage throws', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('full');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    document.body.innerHTML = '<div id="app"></div>';
    const app = document.querySelector<HTMLElement>('#app');
    if (!app) throw new Error('no app');
    mountApp(app, new GameController(parseFen(START_FEN)), undefined, { storage: broken });
    move('e2', 'e4');
    expect(moveText()).toBe('1. e4');
  });
});

describe('Copy PGN', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useRealTimers();
  });

  it('copies the PGN and shows a confirmation that fades', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    mount({ writeText });
    move('e2', 'e4');
    vi.useFakeTimers();
    click('.copy-pgn');
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0]?.[0]).toContain('1. e4 *');
    expect(writeText.mock.calls[0]?.[0]).toContain('[Result "*"]');
    await vi.advanceTimersByTimeAsync(0);
    expect(document.querySelector('.copy-status')?.textContent).toBe('PGN copied');
    await vi.advanceTimersByTimeAsync(2500);
    expect(document.querySelector('.copy-status')?.textContent).toBe('');
  });

  it('reports a failed copy', async () => {
    mount({ writeText: () => Promise.reject(new Error('denied')) });
    click('.copy-pgn');
    await vi.waitFor(() =>
      expect(document.querySelector('.copy-status')?.textContent).toBe('Copy failed'),
    );
  });
});
