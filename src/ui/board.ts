import { fileOf, rankOf, squareFromCoords, squareToName } from '../engine';
import type { Board, Color, Piece, PieceType, Square } from '../engine';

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

/** Builds the board element. Rows run rank 8 to rank 1 (white at the bottom). */
export interface BoardView {
  selected?: Square | null;
  targets?: readonly Square[];
}

export function renderBoard(board: Board, view: BoardView = {}): HTMLElement {
  const root = document.createElement('div');
  root.className = 'board';
  root.setAttribute('role', 'grid');
  root.setAttribute('aria-label', 'Chess board');

  for (let rank = 7; rank >= 0; rank--) {
    const row = document.createElement('div');
    row.className = 'board-row';
    row.setAttribute('role', 'row');
    for (let file = 0; file < 8; file++) {
      const sq = squareFromCoords(file, rank);
      const name = squareToName(sq);
      const piece = board[sq] ?? null;
      const cell = document.createElement('div');
      cell.className = `square ${(fileOf(sq) + rankOf(sq)) % 2 === 0 ? 'dark' : 'light'}`;
      cell.setAttribute('role', 'gridcell');
      cell.dataset.square = name;
      cell.setAttribute(
        'aria-label',
        piece ? `${pieceLabel(piece)} on ${name}` : `empty square ${name}`,
      );
      if (view.selected === sq) cell.classList.add('selected');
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
      if (file === 0) cell.appendChild(coord('rank-label', String(rank + 1)));
      if (rank === 0) cell.appendChild(coord('file-label', FILES.charAt(file)));
      row.appendChild(cell);
    }
    root.appendChild(row);
  }
  return root;
}

function coord(cls: string, text: string): HTMLElement {
  const el = document.createElement('span');
  el.className = cls;
  el.setAttribute('aria-hidden', 'true');
  el.textContent = text;
  return el;
}

export const BOARD_CSS = `
.board { width: min(96vw, 560px); aspect-ratio: 1; margin: 0 auto; display: grid; grid-template-rows: repeat(8, 1fr); border: 2px solid #333; }
.board-row { display: grid; grid-template-columns: repeat(8, 1fr); }
.square { position: relative; display: flex; align-items: center; justify-content: center; container-type: size; }
.square.light { background: #f0d9b5; }
.square.dark { background: #b58863; }
.square { cursor: pointer; }
.square.selected { background: #f6f669; }
.square.target::after { content: ''; position: absolute; width: 28%; height: 28%; border-radius: 50%; background: rgba(20, 85, 30, 0.5); pointer-events: none; }
.square.target.capture::after { width: 90%; height: 90%; background: none; border: 4px solid rgba(20, 85, 30, 0.5); box-sizing: border-box; }
.turn { text-align: center; font: 600 1.1rem sans-serif; margin: 0.75rem 0; }
.piece { font-size: 70cqmin; line-height: 1; user-select: none; }
.piece.w { color: #fff; text-shadow: 0 0 2px #000, 0 0 1px #000; }
.piece.b { color: #111; }
.rank-label, .file-label { position: absolute; font: 600 clamp(8px, 2.5vw, 12px) sans-serif; opacity: 0.8; }
.rank-label { top: 2px; left: 3px; }
.file-label { bottom: 1px; right: 3px; }
.square.light .rank-label, .square.light .file-label { color: #b58863; }
.square.dark .rank-label, .square.dark .file-label { color: #f0d9b5; }
`;
