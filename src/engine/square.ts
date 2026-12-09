import type { Square } from './types';

const FILES = 'abcdefgh';

export function squareFromCoords(file: number, rank: number): Square {
  return rank * 8 + file;
}

export function fileOf(sq: Square): number {
  return sq % 8;
}

export function rankOf(sq: Square): number {
  return Math.floor(sq / 8);
}

export function isValidSquare(sq: number): boolean {
  return Number.isInteger(sq) && sq >= 0 && sq < 64;
}

export function squareToName(sq: Square): string {
  if (!isValidSquare(sq)) throw new Error(`Invalid square index: ${sq}`);
  return `${FILES[fileOf(sq)]}${rankOf(sq) + 1}`;
}

export function nameToSquare(name: string): Square {
  if (!/^[a-h][1-8]$/.test(name)) throw new Error(`Invalid square name: "${name}"`);
  return squareFromCoords(FILES.indexOf(name[0] as string), Number(name[1]) - 1);
}
