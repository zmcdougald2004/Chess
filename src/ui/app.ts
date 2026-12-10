import { START_FEN, nameToSquare, parseFen, squareToName } from '../engine';
import type { PromotionPiece, Square } from '../engine';
import {
  moveFocus,
  renderBoard,
  renderCaptured,
  renderMoveList,
  renderPromotionPicker,
} from './board';
import { GameController } from './controller';
import { createBeeper } from './sound';
import type { MoveSound } from './sound';

/** Builds the game UI inside `app` and wires mouse and keyboard input. */
export function mountApp(
  app: HTMLElement,
  controller: GameController = new GameController(parseFen(START_FEN)),
  sound: MoveSound = createBeeper(),
): void {
  const button = (cls: string, text: string): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.textContent = text;
    return b;
  };

  const title = document.createElement('h1');
  title.className = 'app-title';
  title.textContent = 'Chess';

  const turn = document.createElement('p');
  turn.setAttribute('aria-live', 'polite');

  const promotionHost = document.createElement('div');
  const boardHost = document.createElement('div');
  const newGame = button('new-game', 'New game');
  const undo = button('undo', 'Undo');
  const flip = button('flip', 'Flip board');
  const controls = document.createElement('div');
  controls.className = 'controls';
  const soundToggle = button('sound-toggle', 'Sound: off');
  soundToggle.setAttribute('aria-pressed', 'false');
  controls.append(undo, flip, soundToggle, newGame);
  const capturedTop = document.createElement('div');
  const capturedBottom = document.createElement('div');
  const moveHost = document.createElement('div');

  app.replaceChildren(
    title,
    turn,
    promotionHost,
    capturedTop,
    boardHost,
    capturedBottom,
    controls,
    moveHost,
  );

  // Sounds are off until the player turns them on.
  let soundOn = false;

  // The square the keyboard cursor is on; survives re-renders.
  let cursor: Square | null = null;

  const squareEl = (sq: Square | null): HTMLElement | null =>
    sq === null
      ? null
      : boardHost.querySelector<HTMLElement>(`[data-square="${squareToName(sq)}"]`);

  const render = (focusTarget: 'board' | 'promotion' | 'keep' = 'keep'): void => {
    const hadBoardFocus = boardHost.contains(document.activeElement);
    turn.className = controller.isOver ? 'game-over' : 'turn';
    turn.textContent = controller.turnText;
    const pending = controller.promotion;
    promotionHost.replaceChildren(
      ...(pending ? [renderPromotionPicker(controller.state.turn, pending.options)] : []),
    );
    boardHost.replaceChildren(
      renderBoard(controller.state.board, {
        selected: controller.selected,
        targets: controller.targets,
        check: controller.checkSquare,
        flipped: controller.flipped,
        lastMove: controller.lastMove,
        focus: cursor,
      }),
    );
    // The side shown at the bottom keeps its captures at the bottom.
    const bottom = controller.flipped ? 'b' : 'w';
    const top = bottom === 'w' ? 'b' : 'w';
    capturedTop.replaceChildren(renderCaptured(top, controller.capturedBy(top)));
    capturedBottom.replaceChildren(renderCaptured(bottom, controller.capturedBy(bottom)));
    const rows = controller.moveList;
    moveHost.replaceChildren(renderMoveList(rows));
    undo.disabled = rows.length === 0;
    if (focusTarget === 'promotion') {
      promotionHost.querySelector<HTMLElement>('button')?.focus();
    } else if (focusTarget === 'board' || hadBoardFocus) {
      squareEl(cursor ?? controller.selected)?.focus();
    }
  };

  const cellSquare = (target: EventTarget | null): Square | null => {
    const cell = (target as Element | null)?.closest<HTMLElement>('[data-square]');
    return cell?.dataset.square ? nameToSquare(cell.dataset.square) : null;
  };

  const activate = (sq: Square): void => {
    cursor = sq;
    const hadPromotion = controller.promotion !== null;
    const before = controller.plies;
    if (!controller.click(sq)) return;
    if (soundOn && controller.plies > before) {
      sound.play(controller.lastMoveWasCapture);
    }
    render(controller.promotion && !hadPromotion ? 'promotion' : 'board');
  };

  // Listeners live on persistent elements, so render() never re-attaches them.
  boardHost.addEventListener('click', (event) => {
    const sq = cellSquare(event.target);
    if (sq !== null) activate(sq);
  });
  boardHost.addEventListener('keydown', (event) => {
    const sq = cellSquare(event.target);
    if (sq === null) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      activate(sq);
    } else if (event.key === 'Escape') {
      if (controller.cancelPromotion() || controller.clearSelection()) {
        cursor = sq;
        render('board');
      }
    } else if (event.key.startsWith('Arrow')) {
      event.preventDefault();
      const next = moveFocus(sq, event.key, controller.flipped);
      if (next === null) return;
      cursor = next;
      squareEl(sq)?.setAttribute('tabindex', '-1');
      const el = squareEl(next);
      el?.setAttribute('tabindex', '0');
      el?.focus();
    }
  });
  promotionHost.addEventListener('click', (event) => {
    const btn = (event.target as Element).closest<HTMLElement>('[data-piece]');
    if (!btn?.dataset.piece) return;
    if (controller.choosePromotion(btn.dataset.piece as PromotionPiece)) {
      if (soundOn) sound.play(controller.lastMoveWasCapture);
      render('board');
    }
  });
  promotionHost.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    // Dismiss without moving and hand focus back to the board.
    if (controller.cancelPromotion()) render('board');
  });
  newGame.addEventListener('click', () => {
    controller.reset();
    cursor = null;
    render();
  });
  undo.addEventListener('click', () => {
    if (controller.undo()) render();
  });
  soundToggle.addEventListener('click', () => {
    soundOn = !soundOn;
    soundToggle.textContent = soundOn ? 'Sound: on' : 'Sound: off';
    soundToggle.setAttribute('aria-pressed', String(soundOn));
  });
  flip.addEventListener('click', () => {
    controller.flip();
    render();
  });

  render();
}
