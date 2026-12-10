import { describe, expect, it } from 'vitest';
import { START_FEN, parseFen } from '../engine';
import { ComputerPlayer } from './client';
import type { WorkerLike } from './client';

function fake() {
  const w = {
    onmessage: null,
    onerror: null,
    sent: [] as { id: number; depth: number }[],
    terminated: false,
    postMessage(m: { id: number; depth: number }) {
      this.sent.push(m);
    },
    terminate() {
      this.terminated = true;
    },
  };
  return w;
}

describe('ComputerPlayer', () => {
  it('posts the position and resolves with the worker move', async () => {
    const w = fake();
    const player = new ComputerPlayer(() => w as unknown as WorkerLike, 2);
    const p = player.chooseMove(parseFen(START_FEN));
    expect(w.sent[0]?.depth).toBe(2);
    (w as unknown as WorkerLike).onmessage?.({ data: { id: w.sent[0]?.id ?? 0, move: { from: 12, to: 28 } } });
    await expect(p).resolves.toEqual({ from: 12, to: 28 });
  });

  it('resolves null when cancelled and terminates the worker', async () => {
    const w = fake();
    const player = new ComputerPlayer(() => w as unknown as WorkerLike);
    const p = player.chooseMove(parseFen(START_FEN));
    player.cancel();
    await expect(p).resolves.toBeNull();
    expect(w.terminated).toBe(true);
  });

  it('resolves null on worker error', async () => {
    const w = fake();
    const player = new ComputerPlayer(() => w as unknown as WorkerLike);
    const p = player.chooseMove(parseFen(START_FEN));
    (w as unknown as WorkerLike).onerror?.(new Error('boom'));
    await expect(p).resolves.toBeNull();
  });
});
