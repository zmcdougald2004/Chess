import { START_FEN, nameToSquare, parseFen } from './engine';
import { BOARD_CSS, GameController, renderBoard } from './ui';

const style = document.createElement('style');
style.textContent = BOARD_CSS;
document.head.appendChild(style);

const app = document.querySelector<HTMLDivElement>('#app');
if (app) {
  const root = app;
  const controller = new GameController(parseFen(START_FEN));

  const render = (): void => {
    const turn = document.createElement('p');
    turn.className = 'turn';
    turn.setAttribute('aria-live', 'polite');
    turn.textContent = controller.turnText;
    const board = renderBoard(controller.state.board, {
      selected: controller.selected,
      targets: controller.targets,
    });
    board.addEventListener('click', (event) => {
      const cell = (event.target as Element).closest<HTMLElement>('[data-square]');
      if (!cell?.dataset.square) return;
      if (controller.click(nameToSquare(cell.dataset.square))) render();
    });
    root.replaceChildren(turn, board);
  };

  render();
}
