export type PadKey = { id: string; x: number; y: number; value?: number };
const stone = (value: number, col: number, row: number): PadKey => ({
  id: 'answer-' + value,
  value,
  x: 62 + col * 94,
  y: 784 + row * 96,
});
const erase = { id: 'erase', x: 532, y: 880 };
export const previewStone = { id: 'number-preview', x: 532, y: 784 };

export function keys(max: number): PadKey[] {
  if (max <= 5)
    return [
      ...Array.from({ length: max + 1 }, (_, n) => stone(n, (n % 3) + 1, Math.floor(n / 3))),
      { ...erase, x: 438 },
    ];
  if (max <= 10) {
    const choices = Array.from({ length: max + 1 }, (_, n) => stone(n, n % 6, Math.floor(n / 6)));
    return [...choices, erase];
  }
  const numbers = Array.from({ length: 10 }, (_, i) => stone((i + 1) % 10, i % 5, Math.floor(i / 5)));
  return [...numbers, previewStone, erase];
}
// A draft can be written straight into a selected socket or picked up
// before choosing one. Time and solution values never drive this state.
export class NumberEntry {
  target: string | null = null;
  loose: number | null = null;
  typed: number | null = null;
  reset() {
    this.target = null;
    this.loose = null;
    this.typed = null;
  }
  select(key: string) {
    this.reset();
    this.target = key;
  }
  input(n: number, max: number, keyboard = false): number | null {
    const compose = max > 10 || (keyboard && max === 10 && this.typed === 1 && n === 0);
    const value = compose && this.typed !== null ? this.typed * 10 + n : n;
    if (!Number.isSafeInteger(value) || value < 0 || value > max) return null;
    this.typed = value;
    if (!this.target) this.loose = value;
    return value;
  }
  erase(current: number, max: number) {
    this.typed = max > 10 && current >= 10 ? Math.trunc(current / 10) : null;
    if (!this.target) this.loose = this.typed;
    return this.typed;
  }
}
