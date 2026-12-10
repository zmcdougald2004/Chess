import { fileOf, rankOf, squareFromCoords, squareToName } from '../engine';
import type { MoveRow } from './controller';
import type { Board, Color, Piece, PieceType, PromotionPiece, Square } from '../engine';

const GLYPHS: Record<Color, Record<PieceType, string>> = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};

const PIECE_NAMES: Record<PieceType, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};

const COLOR_NAMES: Record<Color, string> = { w: 'white', b: 'black' };
const FILES = 'abcdefgh';

export function pieceLabel(piece: Piece): string {
  return `${COLOR_NAMES[piece.color]} ${PIECE_NAMES[piece.type]}`;
}

export interface BoardView {
  selected?: Square | null;
  targets?: readonly Square[];
  /** Square of a king in check. */
  check?: Square | null;
  /** From and to squares of the last move. */
  lastMove?: { from: Square; to: Square } | null;
  /** Show the board from Black's side. */
  flipped?: boolean;
  /** Square in the tab order (roving tabindex). Defaults to the selection, else the first square. */
  focus?: Square | null;
}

/**
 * Next square for an arrow key, in screen directions (so it follows a flipped board).
 * Returns null for other keys or at the board edge.
 */
export function moveFocus(sq: Square, key: string, flipped = false): Square | null {
  const sign = flipped ? -1 : 1;
  let file = fileOf(sq);
  let rank = rankOf(sq);
  if (key === 'ArrowRight') file += sign;
  else if (key === 'ArrowLeft') file -= sign;
  else if (key === 'ArrowUp') rank += sign;
  else if (key === 'ArrowDown') rank -= sign;
  else return null;
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
  return squareFromCoords(file, rank);
}

/** Builds the board element. Rows run rank 8 to rank 1 (white at the bottom). */
export function renderBoard(board: Board, view: BoardView = {}): HTMLElement {
  const root = document.createElement('div');
  root.className = 'board';
  root.setAttribute('role', 'grid');
  root.setAttribute('aria-label', 'Chess board');

  const flipped = view.flipped === true;
  const firstSquare = squareFromCoords(flipped ? 7 : 0, flipped ? 0 : 7);
  const tabSquare = view.focus ?? view.selected ?? firstSquare;
  for (let r = 0; r < 8; r++) {
    const rank = flipped ? r : 7 - r;
    const row = document.createElement('div');
    row.className = 'board-row';
    row.setAttribute('role', 'row');
    for (let f = 0; f < 8; f++) {
      const file = flipped ? 7 - f : f;
      const sq = squareFromCoords(file, rank);
      const name = squareToName(sq);
      const piece = board[sq] ?? null;
      const cell = document.createElement('div');
      cell.className = `square ${(fileOf(sq) + rankOf(sq)) % 2 === 0 ? 'dark' : 'light'}`;
      cell.setAttribute('role', 'gridcell');
      cell.dataset.square = name;
      const states: string[] = [];
      if (view.selected === sq) states.push('selected');
      if (view.targets?.includes(sq)) states.push(piece ? 'capture available' : 'legal move');
      if (view.check === sq) states.push('in check');
      const base = piece ? `${pieceLabel(piece)} on ${name}` : `empty square ${name}`;
      cell.setAttribute('aria-label', states.length ? `${base}, ${states.join(', ')}` : base);
      cell.setAttribute('aria-selected', view.selected === sq ? 'true' : 'false');
      cell.tabIndex = sq === tabSquare ? 0 : -1;
      if (view.selected === sq) cell.classList.add('selected');
      if (view.check === sq) cell.classList.add('check');
      if (view.lastMove?.from === sq || view.lastMove?.to === sq) cell.classList.add('last-move');
      if (view.targets?.includes(sq)) {
        cell.classList.add('target');
        if (piece) cell.classList.add('capture');
      }
      if (piece) {
        const span = document.createElement('span');
        span.className = `piece ${piece.color}`;
        span.setAttribute('aria-hidden', 'true');
        span.textContent = GLYPHS[piece.color][piece.type];
        cell.appendChild(span);
      }
      if (f === 0) cell.appendChild(coord('rank-label', String(rank + 1)));
      if (r === 7) cell.appendChild(coord('file-label', FILES.charAt(file)));
      row.appendChild(cell);
    }
    root.appendChild(row);
  }
  return root;
}

/** Builds one side's captured-pieces strip: the opponent pieces `color` has taken. */
export function renderCaptured(color: Color, pieces: readonly Piece[]): HTMLElement {
  const root = document.createElement('div');
  root.className = `captured captured-${color}`;
  root.setAttribute('role', 'group');
  const who = COLOR_NAMES[color];
  root.setAttribute(
    'aria-label',
    pieces.length === 0 ? `Pieces captured by ${who}: none` : `Pieces captured by ${who}`,
  );
  for (const p of pieces) {
    const span = document.createElement('span');
    span.className = `piece ${p.color}`;
    span.setAttribute('role', 'img');
    span.setAttribute('aria-label', pieceLabel(p));
    span.textContent = GLYPHS[p.color][p.type];
    root.appendChild(span);
  }
  return root;
}

const PROMOTION_NAMES: Record<PromotionPiece, string> = {
  q: 'queen',
  r: 'rook',
  b: 'bishop',
  n: 'knight',
};

/** Builds the promotion picker: one button per piece, carrying `data-piece`. */
export function renderPromotionPicker(
  color: Color,
  options: readonly PromotionPiece[],
): HTMLElement {
  const root = document.createElement('div');
  root.className = 'promotion';
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Choose promotion piece');
  for (const type of options) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `promotion-choice piece ${color}`;
    btn.dataset.piece = type;
    btn.setAttribute('aria-label', `Promote to ${PROMOTION_NAMES[type]}`);
    btn.textContent = GLYPHS[color][type];
    root.appendChild(btn);
  }
  return root;
}

/** Builds the move list panel: an ordered list of numbered SAN pairs. */
export function renderMoveList(rows: readonly MoveRow[]): HTMLElement {
  const root = document.createElement('ol');
  root.className = 'move-list';
  root.setAttribute('aria-label', 'Moves');
  for (const row of rows) {
    const li = document.createElement('li');
    li.textContent = `${row.number}. ${row.white ?? '...'}${row.black ? ` ${row.black}` : ''}`;
    root.appendChild(li);
  }
  return root;
}

/** Rank/file labels are decoration (aria-hidden): each square's aria-label already names it. */
function coord(cls: string, text: string): HTMLElement {
  const el = document.createElement('span');
  el.className = cls;
  el.setAttribute('aria-hidden', 'true');
  el.textContent = text;
  return el;
}

export const BOARD_CSS = `
body { margin: 0; }
.app-title { text-align: center; font: 700 1.6rem sans-serif; margin: 0.5rem 0 0; }
.board { width: min(100vw, calc(100vh - 12rem), 900px); aspect-ratio: 1; margin: 0 auto; box-sizing: border-box; touch-action: none; display: grid; grid-template-rows: repeat(8, 1fr); border: 2px solid #333; }
.board-row { display: grid; grid-template-columns: repeat(8, 1fr); }
.square { position: relative; display: flex; align-items: center; justify-content: center; container-type: size; }
.square.light { background: #f0d9b5; }
.square.dark { background: #b58863; }
.square { cursor: pointer; }
.square:hover { filter: brightness(1.08); }
.square:focus { outline: none; }
.square:focus-visible { outline: 3px solid #1a5fb4; outline-offset: -3px; z-index: 1; }
.promotion-choice:hover { background: #f6e3bf; }
.promotion-choice:focus-visible { outline: 3px solid #1a5fb4; outline-offset: 2px; }
.square.selected { background: #f6f669; }
.square.last-move { box-shadow: inset 0 0 0 100cqmin rgba(255, 213, 0, 0.35); }
.square.check { background: radial-gradient(circle, #ff4d4d 30%, #c0392b 100%); }
.square.target::after { content: ''; position: absolute; width: 28%; height: 28%; border-radius: 50%; background: rgba(20, 85, 30, 0.5); pointer-events: none; }
.square.target.capture::after { width: 90%; height: 90%; background: none; border: 4px solid rgba(20, 85, 30, 0.5); box-sizing: border-box; }
.captured { display: flex; flex-wrap: wrap; justify-content: center; min-height: 1.6rem; margin: 0.25rem auto; width: min(96vw, 900px); }
.captured .piece { font-size: 1.4rem; }
.turn { text-align: center; font: 600 1.1rem sans-serif; margin: 0.75rem 0; }
.game-over { text-align: center; font: 700 1.2rem sans-serif; margin: 0.5rem auto; padding: 0.5rem 1rem; width: fit-content; background: #333; color: #fff; border-radius: 6px; }
.promotion { display: flex; justify-content: center; gap: 0.5rem; margin: 0.5rem 0; }
.promotion-choice { font-size: 2.5rem; width: 4rem; height: 4rem; cursor: pointer; background: #f0d9b5; border: 2px solid #333; border-radius: 6px; }
.move-list { list-style: none; margin: 0.5rem auto; padding: 0.5rem 1rem; width: min(94vw, 900px); max-height: 8rem; overflow-y: auto; font: 500 0.95rem monospace; box-sizing: border-box; border: 1px solid #ccc; border-radius: 6px; }
.move-list li { display: inline-block; margin-right: 1rem; }
.controls { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.75rem; }
.new-game, .undo, .flip, .sound-toggle { display: block; margin: 0.75rem auto; font: 600 1rem sans-serif; padding: 0.5rem 1.25rem; cursor: pointer; }
.piece { line-height: 1; user-select: none; }
.square .piece { font-size: min(8.75vw, calc((100vh - 12rem) * 0.0875), 78px); }
@supports (font-size: 1cqmin) { .square .piece { font-size: 70cqmin; } }
.square .piece.dragging { opacity: 0.3; }
.drag-ghost { position: fixed; z-index: 10; display: flex; align-items: center; justify-content: center; pointer-events: none; touch-action: none; }
.piece.w { color: #fff; text-shadow: 0 0 2px #000, 0 0 1px #000; }
.piece.b { color: #111; }
.rank-label, .file-label { position: absolute; font: 600 clamp(8px, 2.5vw, 12px) sans-serif; opacity: 0.8; }
.rank-label { top: 2px; left: 3px; }
.file-label { bottom: 1px; right: 3px; }
.square.light .rank-label, .square.light .file-label { color: #b58863; }
.square.dark .rank-label, .square.dark .file-label { color: #f0d9b5; }
`;
