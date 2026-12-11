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
const select = (cls: string, value: string) => {
  const s = document.querySelector<HTMLSelectElement>(`select.${cls}`);
  if (!s) throw new Error(`no ${cls}`);
  s.value = value;
  s.dispatchEvent(new Event('change'));
};
const lastWorker = () => {
  const w = workers[workers.length - 1];
  if (!w) throw new Error('no worker');
  return w;
};
const depthOf = () => {
  const reqs = lastWorker().requests;
  return reqs[reqs.length - 1]?.depth ?? 0;
};
const status = () => document.querySelector('.computer-status')?.textContent;

describe('difficulty, thinking indicator and error recovery', () => {
  beforeEach(() => {
    workers = [];
    document.body.innerHTML = '<div id="app"></div>';
    const app = document.querySelector<HTMLElement>('#app');
    if (!app) throw new Error('no app');
    mountApp(app, new GameController(parseFen(START_FEN)), undefined, {
      createWorker: () => {
        const w = new FakeWorker();
        workers.push(w);
        return w;
      },
    });
  });

  it('offers Easy, Medium and Hard', () => {
    const options = [...document.querySelectorAll<HTMLOptionElement>('select.difficulty option')];
    expect(options.map((o) => o.textContent)).toEqual(['Easy', 'Medium', 'Hard']);
  });

  it('maps the selector to search depth', () => {
    select('opponent', 'w');
    const medium = depthOf();
    select('difficulty', 'easy');
    const easy = depthOf();
    select('difficulty', 'hard');
    const hard = depthOf();
    expect(easy).toBeLessThan(medium);
    expect(hard).toBeGreaterThan(medium);
  });

  it('shows a thinking indicator until the reply arrives', async () => {
    select('opponent', 'w');
    expect(status()).toBe('Computer is thinking…');
    const req = lastWorker().requests[0];
    lastWorker().onmessage?.({
      data: { id: req?.id ?? -1, move: { from: nameToSquare('e2'), to: nameToSquare('e4') } },
    });
    await flush();
    expect(status()).toBe('');
  });

  it('unlocks the board and explains when the worker errors', async () => {
    select('opponent', 'w');
    lastWorker().onerror?.(new Error('boom'));
    await flush();
    expect(status()).toContain('failed');
    expect(document.querySelector<HTMLSelectElement>('select.opponent')?.value).toBe('none');
    sq('d2')?.click();
    sq('d4')?.click();
    expect(sq('d4')?.getAttribute('aria-label')).toBe('white pawn on d4');
  });
});
