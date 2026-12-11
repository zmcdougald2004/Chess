import { ComputerPlayer } from '../ai/client';
import type { WorkerLike } from '../ai/client';
import { DIFFICULTY_DEPTH } from '../ai/search';
import type { Difficulty } from '../ai/search';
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
import { attachDrag } from './drag';
import type { StoredMove } from './controller';
import { createBeeper } from './sound';
import type { MoveSound } from './sound';

/** localStorage key holding the saved game. */
export const SAVE_KEY = 'chess.game.v1';

/** Where the game is saved and how PGN is copied; both optional so tests can inject mocks. */
export interface AppOptions {
  readonly storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
  readonly clipboard?: Pick<Clipboard, 'writeText'> | null;
  /** Creates the search worker; without it the computer opponent option is not offered. */
  readonly createWorker?: () => WorkerLike;
}

function parseSaved(raw: string | null): StoredMove[] | null {
  if (raw === null) return null;
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return null;
    const moves: StoredMove[] = [];
    for (const item of data as unknown[]) {
      if (typeof item !== 'object' || item === null) return null;
      const { from, to, promotion } = item as Record<string, unknown>;
      if (typeof from !== 'number' || typeof to !== 'number') return null;
      if (promotion === undefined) moves.push({ from, to });
      else if (promotion === 'q' || promotion === 'r' || promotion === 'b' || promotion === 'n') {
        moves.push({ from, to, promotion });
      } else return null;
    }
    return moves;
  } catch {
    return null;
  }
}

/** Builds the game UI inside `app` and wires mouse and keyboard input. */
export function mountApp(
  app: HTMLElement,
  controller: GameController = new GameController(parseFen(START_FEN)),
  sound: MoveSound = createBeeper(),
  options: AppOptions = {},
): void {
  const storage = options.storage ?? null;
  const save = (): void => {
    try {
      if (controller.plies === 0) storage?.removeItem(SAVE_KEY);
      else storage?.setItem(SAVE_KEY, JSON.stringify(controller.moves));
    } catch {
      // Storage may be full or blocked; the game still works without saving.
    }
  };
  if (storage && controller.plies === 0) {
    let saved: StoredMove[] | null = null;
    try {
      saved = parseSaved(storage.getItem(SAVE_KEY));
    } catch {
      saved = null;
    }
    // A missing, corrupt or illegal save leaves a fresh game.
    if (saved !== null) controller.replay(saved);
  }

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
  const opponent = document.createElement('select');
  opponent.className = 'opponent';
  opponent.setAttribute('aria-label', 'Opponent');
  for (const [value, label] of [
    ['none', 'Two players'],
    ['b', 'Computer plays Black'],
    ['w', 'Computer plays White'],
  ] as const) {
    const o = document.createElement('option');
    o.value = value;
    o.textContent = label;
    opponent.append(o);
  }
  const endGame = button('end-game', 'End game');
  endGame.hidden = true;
  const difficulty = document.createElement('select');
  difficulty.className = 'difficulty';
  difficulty.setAttribute('aria-label', 'Difficulty');
  for (const [value, label] of [
    ['easy', 'Easy'],
    ['medium', 'Medium'],
    ['hard', 'Hard'],
  ] as const) {
    const o = document.createElement('option');
    o.value = value;
    o.textContent = label;
    difficulty.append(o);
  }
  difficulty.value = 'medium';
  const computerStatus = document.createElement('span');
  computerStatus.className = 'computer-status';
  computerStatus.setAttribute('role', 'status');
  const copyPgn = button('copy-pgn', 'Copy PGN');
  const copyStatus = document.createElement('span');
  copyStatus.className = 'copy-status';
  copyStatus.setAttribute('role', 'status');
  controls.append(undo, flip, soundToggle, copyPgn, copyStatus, newGame);
  if (options.createWorker) controls.prepend(opponent, endGame, difficulty, computerStatus);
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

  // Plies on screen at the last render; lets a drag drop tell whether it played a move.
  let shownPlies = controller.plies;

  // The square the keyboard cursor is on; survives re-renders.
  let cursor: Square | null = null;

  const squareEl = (sq: Square | null): HTMLElement | null =>
    sq === null
      ? null
      : boardHost.querySelector<HTMLElement>(`[data-square="${squareToName(sq)}"]`);

  // Computer opponent: which colour it plays (null = two players).
  let computerColor: 'w' | 'b' | null = null;
  const computer = options.createWorker ? new ComputerPlayer(options.createWorker) : null;
  let thinking = false;
  let requestId = 0;
  let computerNotice = '';
  const showComputerStatus = (): void => {
    computerStatus.textContent = thinking ? 'Computer is thinking…' : computerNotice;
  };
  const level = (): Difficulty =>
    difficulty.value === 'easy' || difficulty.value === 'hard' ? difficulty.value : 'medium';
  const isComputerTurn = (): boolean =>
    computerColor !== null && !controller.isOver && controller.state.turn === computerColor;

  const requestComputerMove = (): void => {
    if (!computer || thinking || !isComputerTurn() || controller.promotion) return;
    thinking = true;
    computerNotice = '';
    showComputerStatus();
    const plies = controller.plies;
    const request = ++requestId;
    void computer.chooseMove(controller.state, DIFFICULTY_DEPTH[level()]).then((move) => {
      if (request !== requestId) return; // cancelled or superseded
      thinking = false;
      if (!move && isComputerTurn()) {
        // The worker failed: hand both sides back to the humans rather than freezing the board.
        computerColor = null;
        opponent.value = 'none';
        computerNotice = 'The computer failed to move; switched to two players.';
        showComputerStatus();
        render();
        return;
      }
      showComputerStatus();
      // Ignore stale answers: the game changed (undo, new game, mode switch) meanwhile.
      if (!move || controller.plies !== plies || !isComputerTurn()) return;
      if (controller.playMove(move)) {
        if (soundOn) sound.play(controller.lastMoveWasCapture);
        render();
      }
    });
  };

  const stopComputer = (): void => {
    requestId++;
    computer?.cancel();
    thinking = false;
    computerNotice = '';
    showComputerStatus();
  };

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
    // Once a game against the computer is on, the opponent can't change until it ends.
    opponent.hidden = computerColor !== null;
    endGame.hidden = computerColor === null;
    save();
    shownPlies = controller.plies;
    controller.inputLocked = isComputerTurn();
    requestComputerMove();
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
  attachDrag(boardHost, controller, () => {
    if (soundOn && controller.plies > shownPlies) sound.play(controller.lastMoveWasCapture);
    render();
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
  difficulty.addEventListener('change', () => {
    // Restart any search in progress at the new level.
    stopComputer();
    render();
  });
  opponent.addEventListener('change', () => {
    stopComputer();
    computerColor = opponent.value === 'w' || opponent.value === 'b' ? opponent.value : null;
    render();
  });
  endGame.addEventListener('click', () => {
    stopComputer();
    computerColor = null;
    opponent.value = 'none';
    controller.reset();
    cursor = null;
    render();
    opponent.focus();
  });
  newGame.addEventListener('click', () => {
    stopComputer();
    controller.reset();
    cursor = null;
    render();
  });
  undo.addEventListener('click', () => {
    stopComputer();
    // Against the computer, undo also takes back the computer's reply.
    if (controller.undo() && computerColor !== null && controller.state.turn === computerColor) {
      controller.undo();
    }
    render();
  });
  soundToggle.addEventListener('click', () => {
    soundOn = !soundOn;
    soundToggle.textContent = soundOn ? 'Sound: on' : 'Sound: off';
    soundToggle.setAttribute('aria-pressed', String(soundOn));
  });
  let copyTimer: ReturnType<typeof setTimeout> | undefined;
  copyPgn.addEventListener('click', () => {
    const clip =
      options.clipboard ?? (typeof navigator === 'undefined' ? null : navigator.clipboard);
    const show = (text: string): void => {
      copyStatus.textContent = text;
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {
        copyStatus.textContent = '';
      }, 2000);
    };
    if (!clip) {
      show('Copy not available');
      return;
    }
    clip.writeText(controller.pgn).then(
      () => show('PGN copied'),
      () => show('Copy failed'),
    );
  });
  flip.addEventListener('click', () => {
    controller.flip();
    render();
  });

  render();
}
