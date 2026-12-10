import { START_FEN, nameToSquare, parseFen } from './engine';
import type { PromotionPiece } from './engine';
import {
  BOARD_CSS,
  GameController,
  attachDrag,
  renderBoard,
  renderMoveList,
  renderPromotionPicker,
} from './ui';

const style = document.createElement('style');
style.textContent = BOARD_CSS;
document.head.appendChild(style);

const app = document.querySelector<HTMLDivElement>('#app');
if (app) {
  const controller = new GameController(parseFen(START_FEN));

  const title = document.createElement('h1');
  title.className = 'app-title';
  title.textContent = 'Chess';

  const turn = document.createElement('p');
  turn.setAttribute('aria-live', 'polite');

  const promotionHost = document.createElement('div');
  const boardHost = document.createElement('div');

  const newGame = document.createElement('button');
  newGame.type = 'button';
  newGame.className = 'new-game';
  newGame.textContent = 'New game';

  const undo = document.createElement('button');
  undo.type = 'button';
  undo.className = 'undo';
  undo.textContent = 'Undo';

  const flip = document.createElement('button');
  flip.type = 'button';
  flip.className = 'flip';
  flip.textContent = 'Flip board';

  const controls = document.createElement('div');
  controls.className = 'controls';
  controls.append(undo, flip, newGame);

  const moveHost = document.createElement('div');

  app.replaceChildren(title, turn, promotionHost, boardHost, controls, moveHost);

  const render = (): void => {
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
      }),
    );
    const rows = controller.moveList;
    moveHost.replaceChildren(renderMoveList(rows));
    undo.disabled = rows.length === 0;
  };

  // Listeners live on persistent elements, so render() never re-attaches them.
  boardHost.addEventListener('click', (event) => {
    const cell = (event.target as Element).closest<HTMLElement>('[data-square]');
    if (!cell?.dataset.square) return;
    if (controller.click(nameToSquare(cell.dataset.square))) render();
  });
  attachDrag(boardHost, controller, render);
  promotionHost.addEventListener('click', (event) => {
    const btn = (event.target as Element).closest<HTMLElement>('[data-piece]');
    if (!btn?.dataset.piece) return;
    if (controller.choosePromotion(btn.dataset.piece as PromotionPiece)) render();
  });
  newGame.addEventListener('click', () => {
    controller.reset();
    render();
  });

  undo.addEventListener('click', () => {
    if (controller.undo()) render();
  });
  flip.addEventListener('click', () => {
    controller.flip();
    render();
  });

  render();
}
