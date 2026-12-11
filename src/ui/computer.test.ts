// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { nameToSquare, parseFen, START_FEN } from '../engine';
import type { WorkerLike } from '../ai/client';
import { mountApp } from './app';
import { GameController } from './controller';

class FakeWorker implements WorkerLike {
  onmessage: WorkerLike['onmessage'] = null;
  onerror: WorkerLike['onerror'] = null;
  requests: Parameters<WorkerLike['postMessage']>[0][] = [];
  terminated = false;
  postMessage(msg: Parameters<WorkerLike['postMessage']>[0]): void {
    this.requests.push(msg);
  }
  terminate(): void {
    this.terminated = true;
  }
}

let workers: FakeWorker[];
const flush = () => new Promise((r) => setTimeout(r, 0));
const sq = (name: string) => document.querySelector<HTMLElement>(`[data-square="${name}"]`);
const click = (name: string) => sq(name)?.click();
const choose = (value: string) => {
  const select = document.querySelector<HTMLSelectElement>('select.opponent');
  if (!select) throw new Error('no select');
  select.value = value;
  select.dispatchEvent(new Event('change'));
};
const lastWorker = () => {
  const w = workers[workers.length - 1];
  if (!w) throw new Error('no worker');
  return w;
};
const reply = (w: FakeWorker, from: string, to: string) => {
  const req = w.requests[w.requests.length - 1];
  w.onmessage?.({ data: { id: req?.id ?? -1, move: { from: nameToSquare(from), to: nameToSquare(to) } } });
};

const mount = (fen = START_FEN) => {
  document.body.innerHTML = '<div id="app"></div>';
  const app = document.querySelector<HTMLElement>('#app');
  if (!app) throw new Error('no app');
  mountApp(app, new GameController(parseFen(fen)), undefined, {
    createWorker: () => {
      const w = new FakeWorker();
      workers.push(w);
      return w;
    },
  });
};

describe('playing against the computer', () => {
  beforeEach(() => {
    workers = [];
    mount();
  });

  it('offers no opponent choice without a worker factory', () => {
    document.body.innerHTML = '<div id="app"></div>';
    const app = document.querySelector<HTMLElement>('#app');
    if (app) mountApp(app);
    expect(document.querySelector('select.opponent')).toBeNull();
  });

  it('sends the position to the worker after the human moves and plays the reply', async () => {
    choose('b');
    expect(workers).toHaveLength(0);
    click('e2');
    click('e4');
    expect(lastWorker().requests).toHaveLength(1);
    expect(lastWorker().requests[0]?.state.turn).toBe('b');
    // The human cannot move for the computer.
    click('d7');
    click('d5');
    expect(sq('d5')?.getAttribute('aria-label')).toBe('empty square d5');
    reply(lastWorker(), 'e7', 'e5');
    await flush();
    expect(sq('e5')?.getAttribute('aria-label')).toBe('black pawn on e5');
    expect(document.querySelector('.turn')?.textContent).toBe('White to move');
  });

  it('moves first when the computer plays White', () => {
    choose('w');
    expect(lastWorker().requests).toHaveLength(1);
    expect(lastWorker().requests[0]?.state.turn).toBe('w');
  });

  it('ignores an illegal reply', async () => {
    choose('w');
    reply(lastWorker(), 'e2', 'e5');
    await flush();
    expect(sq('e2')?.getAttribute('aria-label')).toBe('white pawn on e2');
  });

  it('cancels the search on new game', async () => {
    choose('w');
    const w = lastWorker();
    document.querySelector<HTMLButtonElement>('button.new-game')?.click();
    expect(w.terminated).toBe(true);
    await flush();
    expect(sq('e4')?.getAttribute('aria-label')).toBe('empty square e4');
  });

  it('undo takes back the computer reply as well', async () => {
    choose('b');
    click('e2');
    click('e4');
    reply(lastWorker(), 'e7', 'e5');
    await flush();
    document.querySelector<HTMLButtonElement>('button.undo')?.click();
    expect(sq('e4')?.getAttribute('aria-label')).toBe('empty square e4');
    expect(sq('e7')?.getAttribute('aria-label')).toBe('black pawn on e7');
    expect(document.querySelector('.turn')?.textContent).toBe('White to move');
  });
});

describe('ending a game against the computer', () => {
  beforeEach(() => {
    workers = [];
    mount();
  });
  const endBtn = () => document.querySelector<HTMLButtonElement>('button.end-game');
  const select = () => document.querySelector<HTMLSelectElement>('select.opponent');

  it('shows the dropdown, not End game, before a game starts', () => {
    expect(select()?.hidden).toBe(false);
    expect(endBtn()?.hidden).toBe(true);
  });

  it('replaces the dropdown with End game once a game has started', () => {
    choose('w');
    expect(select()?.hidden).toBe(true);
    expect(endBtn()?.hidden).toBe(false);
  });

  it('End game resets the board and brings the dropdown back', async () => {
    choose('w');
    reply(lastWorker(), 'e2', 'e4');
    await flush();
    expect(sq('e4')?.getAttribute('aria-label')).toBe('white pawn on e4');
    endBtn()?.click();
    expect(sq('e4')?.getAttribute('aria-label')).toBe('empty square e4');
    expect(sq('e2')?.getAttribute('aria-label')).toBe('white pawn on e2');
    expect(select()?.hidden).toBe(false);
    expect(select()?.value).toBe('none');
    expect(endBtn()?.hidden).toBe(true);
  });

  it('a stale computer move does not land after ending', async () => {
    choose('w');
    const w = lastWorker();
    endBtn()?.click();
    expect(w.terminated).toBe(true);
    reply(w, 'e2', 'e4');
    await flush();
    expect(sq('e4')?.getAttribute('aria-label')).toBe('empty square e4');
    expect(workers).toHaveLength(1);
  });
});
