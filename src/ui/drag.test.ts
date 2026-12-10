// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { START_FEN, nameToSquare, parseFen } from '../engine';
import { renderBoard } from './board';
import { GameController } from './controller';
import { attachDrag } from './drag';

function pointer(type: string, x = 0, y = 0, button = 0): MouseEvent {
  const e = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button });
  Object.defineProperty(e, 'pointerId', { value: 1 });
  return e;
}

const cell = (name: string): HTMLElement => {
  const el = document.querySelector<HTMLElement>(`[data-square="${name}"]`);
  if (!el) throw new Error(`no square ${name}`);
  return el;
};

describe('attachDrag', () => {
  let controller: GameController;
  let host: HTMLElement;
  let render: () => void;
  let dropOn: string | null;

  const setup = (fen = START_FEN): void => {
    controller = new GameController(parseFen(fen));
    host = document.createElement('div');
    document.body.replaceChildren(host);
    render = () => host.replaceChildren(renderBoard(controller.state.board));
    render();
    attachDrag(host, controller, render);
    host.addEventListener('click', (e) => {
      const name = (e.target as Element).closest<HTMLElement>('[data-square]')?.dataset.square;
      if (name && controller.click(nameToSquare(name))) render();
    });
  };

  /** Presses on `from`, moves to `to`, and releases there. */
  const drag = (from: string, to: string): void => {
    dropOn = to;
    cell(from).querySelector('.piece')?.dispatchEvent(pointer('pointerdown', 10, 10));
    host.dispatchEvent(pointer('pointermove', 50, 50));
    host.dispatchEvent(pointer('pointerup', 50, 50));
  };

  beforeEach(() => {
    dropOn = null;
    document.elementFromPoint = () => (dropOn ? cell(dropOn) : null);
    setup();
  });

  it('moves a piece dropped on a legal square', () => {
    drag('e2', 'e4');
    expect(controller.state.board[nameToSquare('e4')]).toEqual({ color: 'w', type: 'p' });
    expect(controller.state.turn).toBe('b');
    expect(document.querySelector('.drag-ghost')).toBeNull();
  });

  it('shows a ghost and the targets while dragging', () => {
    dropOn = 'e4';
    cell('e2').querySelector('.piece')?.dispatchEvent(pointer('pointerdown', 10, 10));
    host.dispatchEvent(pointer('pointermove', 50, 50));
    expect(document.querySelector('.drag-ghost')).not.toBeNull();
    expect(cell('e2').querySelector('.dragging')).not.toBeNull();
    expect(controller.selected).toBe(nameToSquare('e2'));
    host.dispatchEvent(pointer('pointercancel'));
    expect(document.querySelector('.drag-ghost')).toBeNull();
    expect(controller.state.turn).toBe('w');
  });

  it('returns the piece on an illegal drop', () => {
    drag('e2', 'e5');
    expect(controller.state.board[nameToSquare('e2')]).toEqual({ color: 'w', type: 'p' });
    expect(controller.state.turn).toBe('w');
    expect(document.querySelector('.drag-ghost')).toBeNull();
  });

  it('returns the piece when dropped outside the board', () => {
    dropOn = null;
    cell('e2').querySelector('.piece')?.dispatchEvent(pointer('pointerdown', 10, 10));
    host.dispatchEvent(pointer('pointermove', 50, 50));
    host.dispatchEvent(pointer('pointerup', 50, 50));
    expect(controller.state.turn).toBe('w');
  });

  it('ignores drags of the opponent pieces', () => {
    drag('e7', 'e5');
    expect(controller.state.turn).toBe('w');
    expect(controller.selected).toBeNull();
    expect(document.querySelector('.drag-ghost')).toBeNull();
  });

  it('does not capture when dragging an enemy piece while one of ours is selected', () => {
    setup('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1');
    cell('e4').click();
    expect(controller.selected).toBe(nameToSquare('e4'));
    drag('d5', 'a1');
    expect(controller.state.turn).toBe('w');
    expect(controller.state.board[nameToSquare('d5')]).toEqual({ color: 'b', type: 'p' });
    expect(controller.state.board[nameToSquare('e4')]).toEqual({ color: 'w', type: 'p' });
    expect(document.querySelector('.drag-ghost')).toBeNull();
  });

  it('treats a tiny movement as a click, which still selects and moves', () => {
    dropOn = 'e2';
    cell('e2').querySelector('.piece')?.dispatchEvent(pointer('pointerdown', 10, 10));
    host.dispatchEvent(pointer('pointermove', 11, 11));
    host.dispatchEvent(pointer('pointerup', 11, 11));
    cell('e2').click();
    expect(controller.selected).toBe(nameToSquare('e2'));
    cell('e4').click();
    expect(controller.state.turn).toBe('b');
  });

  it('swallows the click that follows a drag', () => {
    drag('e2', 'e4');
    cell('e4').click(); // would otherwise be handled as a click on the pawn
    expect(controller.selected).toBeNull();
  });

  it('ignores non-primary buttons', () => {
    dropOn = 'e4';
    cell('e2').querySelector('.piece')?.dispatchEvent(pointer('pointerdown', 10, 10, 2));
    host.dispatchEvent(pointer('pointermove', 50, 50));
    host.dispatchEvent(pointer('pointerup', 50, 50));
    expect(controller.state.turn).toBe('w');
    expect(controller.selected).toBeNull();
  });

  it('opens the promotion picker when a pawn is dropped on the last rank', () => {
    setup('8/P6k/8/8/8/8/8/K7 w - - 0 1');
    drag('a7', 'a8');
    expect(controller.promotion).not.toBeNull();
    expect(controller.state.turn).toBe('w');
  });
});
