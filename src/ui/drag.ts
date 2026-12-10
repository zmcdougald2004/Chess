import { nameToSquare, squareToName } from '../engine';
import type { Square } from '../engine';
import type { GameController } from './controller';

/** Pixels the pointer must travel before a press becomes a drag. */
const DRAG_THRESHOLD = 5;

interface Drag {
  readonly pointerId: number;
  readonly from: Square;
  readonly startX: number;
  readonly startY: number;
  active: boolean;
  ghost: HTMLElement | null;
}

function squareAt(x: number, y: number): Square | null {
  const name = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-square]')?.dataset
    .square;
  return name ? nameToSquare(name) : null;
}

/**
 * Adds pointer-based drag-and-drop (mouse, touch, pen) to a board host.
 * Move legality comes from the controller; plain clicks still go through the
 * host's own click handler. `onChange` is called after the controller changes.
 */
export function attachDrag(
  host: HTMLElement,
  controller: GameController,
  onChange: () => void,
): void {
  let drag: Drag | null = null;
  let swallowClick = false;

  const cleanup = (): void => {
    drag?.ghost?.remove();
    drag = null;
    host.querySelector('.dragging')?.classList.remove('dragging');
  };

  host.addEventListener('pointerdown', (event) => {
    if (drag || event.button > 0) return;
    if (controller.promotion || controller.isOver || controller.inputLocked) return;
    const target = event.target as Element;
    if (!target.closest('.piece')) return;
    const name = target.closest<HTMLElement>('[data-square]')?.dataset.square;
    if (!name) return;
    drag = {
      pointerId: event.pointerId,
      from: nameToSquare(name),
      startX: event.clientX,
      startY: event.clientY,
      active: false,
      ghost: null,
    };
  });

  host.addEventListener('pointermove', (event) => {
    const d = drag;
    if (!d || event.pointerId !== d.pointerId) return;
    if (!d.active) {
      if (Math.hypot(event.clientX - d.startX, event.clientY - d.startY) < DRAG_THRESHOLD) return;
      if (controller.state.board[d.from]?.color !== controller.state.turn) {
        drag = null; // only the side to move can drag; never touch the controller
        return;
      }
      if (controller.selected !== d.from) {
        controller.click(d.from);
        if (controller.selected !== d.from) {
          drag = null; // not a movable piece of the side to move
          return;
        }
      }
      d.active = true;
      host.setPointerCapture?.(d.pointerId);
      onChange();
      const cell = host.querySelector<HTMLElement>(`[data-square="${squareToName(d.from)}"]`);
      const piece = cell?.querySelector<HTMLElement>('.piece');
      if (cell && piece) {
        const size = cell.getBoundingClientRect().width;
        const ghost = piece.cloneNode(true) as HTMLElement;
        ghost.classList.add('drag-ghost');
        ghost.style.fontSize = `${size * 0.7}px`;
        ghost.style.width = `${size}px`;
        ghost.style.height = `${size}px`;
        document.body.appendChild(ghost);
        d.ghost = ghost;
        piece.classList.add('dragging');
      }
    }
    if (d.ghost) {
      const half = parseFloat(d.ghost.style.width) / 2;
      d.ghost.style.left = `${event.clientX - half}px`;
      d.ghost.style.top = `${event.clientY - half}px`;
    }
  });

  host.addEventListener('pointerup', (event) => {
    const d = drag;
    if (!d || event.pointerId !== d.pointerId) return;
    const wasActive = d.active;
    cleanup();
    if (!wasActive) return; // a plain click; the click handler deals with it
    host.releasePointerCapture?.(event.pointerId);
    swallowClick = true;
    setTimeout(() => {
      swallowClick = false;
    }, 0);
    const to = squareAt(event.clientX, event.clientY);
    // Dropping on a legal target plays the move; anything else returns the piece.
    if (to !== null && controller.targets.includes(to)) controller.click(to);
    onChange();
  });

  host.addEventListener('pointercancel', (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    cleanup();
    onChange();
  });

  // Capture phase, so it runs before the host's own click handler.
  host.addEventListener(
    'click',
    (event) => {
      if (!swallowClick) return;
      swallowClick = false;
      event.stopImmediatePropagation();
    },
    true,
  );
}
