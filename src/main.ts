import { createSearchWorker } from './ai/client';
import { BOARD_CSS, mountApp } from './ui';

const style = document.createElement('style');
style.textContent = BOARD_CSS;
document.head.appendChild(style);

const app = document.querySelector<HTMLDivElement>('#app');
if (app) {
  let storage: Storage | null = null;
  try {
    storage = window.localStorage;
  } catch {
    // Access can throw when storage is blocked.
  }
  mountApp(app, undefined, undefined, { storage, createWorker: createSearchWorker });
}
