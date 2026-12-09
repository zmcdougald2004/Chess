import { START_FEN, parseFen } from './engine';
import { BOARD_CSS, renderBoard } from './ui';

const style = document.createElement('style');
style.textContent = BOARD_CSS;
document.head.appendChild(style);

const app = document.querySelector<HTMLDivElement>('#app');
if (app) {
  const state = parseFen(START_FEN);
  app.replaceChildren(renderBoard(state.board));
}
