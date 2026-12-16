import type { Artwork } from './scenery';

// Compose only when entering a site. Reuse the actual front plane in both
// backends so that the approved global lighting pass includes the new banks.
const banks = new WeakMap<HTMLImageElement, HTMLCanvasElement>();

export function foreground(art: Artwork, den: boolean, current: string) {
  const clean = art[den ? 'den-4' : 'spring-4'];
  if (!current) return clean;
  const left = art[current + '-0'];
  let combined = banks.get(left);
  if (!combined) {
    combined = document.createElement('canvas');
    combined.width = 1600;
    combined.height = 900;
    const c = combined.getContext('2d')!;
    c.drawImage(clean, 0, 0);
    c.drawImage(left, 0, 320);
    c.drawImage(art[current + '-1'], 1200, 320);
    banks.set(left, combined);
  }
  return combined;
}
