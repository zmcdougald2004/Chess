import type { GameState, Move } from '../engine';
import type { SearchRequest, SearchResponse } from './worker';

/** The slice of `Worker` the client needs, so tests can supply a fake. */
export interface WorkerLike {
  onmessage: ((e: { data: SearchResponse }) => void) | null;
  onerror: ((e: unknown) => void) | null;
  postMessage(msg: SearchRequest): void;
  terminate(): void;
}

export const DEFAULT_DEPTH = 3;

/** Asks a worker for the computer's move; cancelling or a newer request resolves older ones to null. */
export class ComputerPlayer {
  private worker: WorkerLike | null = null;
  private nextId = 0;
  private pending: { id: number; resolve: (m: Move | null) => void } | null = null;

  constructor(
    private readonly createWorker: () => WorkerLike,
    private readonly depth = DEFAULT_DEPTH,
  ) {}

  chooseMove(state: GameState, depth: number = this.depth): Promise<Move | null> {
    this.cancel();
    const worker = (this.worker ??= this.start());
    const id = ++this.nextId;
    return new Promise((resolve) => {
      this.pending = { id, resolve };
      worker.postMessage({ id, state: structuredClone(state), depth });
    });
  }

  /** Drops the pending request (its promise resolves to null) and stops the search. */
  cancel(): void {
    const p = this.pending;
    this.pending = null;
    if (p) {
      p.resolve(null);
      this.worker?.terminate();
      this.worker = null;
    }
  }

  private start(): WorkerLike {
    const w = this.createWorker();
    w.onmessage = (e) => {
      const p = this.pending;
      if (!p || p.id !== e.data.id) return;
      this.pending = null;
      p.resolve(e.data.move);
    };
    w.onerror = () => {
      const p = this.pending;
      this.pending = null;
      // A crashed worker is not reused; the next request starts a fresh one.
      this.worker = null;
      w.terminate();
      p?.resolve(null);
    };
    return w;
  }
}

/** Creates the real search worker; only call in a browser. */
export function createSearchWorker(): WorkerLike {
  return new Worker(new URL('./worker.ts', import.meta.url), {
    type: 'module',
  }) as unknown as WorkerLike;
}
