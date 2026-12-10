import { findBestMove } from './search';
import type { GameState, Move } from '../engine';

export interface SearchRequest {
  readonly id: number;
  readonly state: GameState;
  readonly depth: number;
}

export interface SearchResponse {
  readonly id: number;
  readonly move: Move | null;
}

/** Answers one request; kept separate from the worker globals so it can be tested. */
export function handleRequest(req: SearchRequest): SearchResponse {
  return { id: req.id, move: findBestMove(req.state, req.depth) };
}

// Only runs inside a dedicated worker.
// (No `document` and a global `self`; this file is also imported by tests in Node.)
if (typeof document === 'undefined' && typeof self !== 'undefined') {
  const scope = self as unknown as {
    onmessage: ((e: MessageEvent<SearchRequest>) => void) | null;
    postMessage(m: SearchResponse): void;
  };
  scope.onmessage = (e) => scope.postMessage(handleRequest(e.data));
}
