// Incised personal marks. The symbol survives polishing, regardless of lesson or color.
const seals = [
  'M0 -14 C4 -7 10 -3 10 3 A10 10 0 1 1 -10 3 C-10 -3 -5 -7 0 -14 Z M-6 3 Q-6 7 -2 8',
  'M-13 1 Q-10 -12 0 -12 Q10 -12 13 1 Q7 5 -13 1 Z M-3 3 L-5 12 L5 12 L3 3 M-6 -4 L-5 -5 M3 -7 L5 -6',
  'M-13 6 L-11 -7 -4 -1 0 -12 5 -2 12 -6 11 8 M-11 11 Q0 5 11 11',
  'M0 -6 C-2 -18 -13 -10 -7 -4 C-18 -6 -16 7 -6 5 C-13 14 0 17 1 7 C6 18 17 8 8 4 C21 2 12 -12 5 -5 Q6 -13 0 -6 M-2 0 A2 2 0 1 0 2 0 A2 2 0 1 0 -2 0',
  'M-8 9 Q-15 -6 12 -12 Q13 14 -8 9 M-12 13 L6 -5 M-2 4 L-3 -3',
  'M2 -14 L-9 2 H-1 L-3 14 10 -3 H2 Z',
  'M-12 -12 L-5 -6 Q0 -8 5 -6 L12 -12 10 0 0 12 -10 0 Z M-9 1 L0 7 9 1',
].map((d) => new Path2D(d));

export function boardMark(c, num, p, x, y, h, polished) {
  const value = p.cost;
  const dark = ['#59223d', '#173f40', '#173c61', '#502812'][p.mineral];
  const big = h >= 74;
  if (big) {
    c.save();
    c.translate(x, y - h * (polished ? 0.153 : 0.081));
    const z = h / (polished ? 175 : 189);
    c.scale(z, z);
    c.strokeStyle = '#fff9eef2';
    c.lineWidth = 5;
    c.stroke(seals[p.index]);
    c.strokeStyle = dark;
    c.lineWidth = 3.1;
    c.stroke(seals[p.index]);
    c.restore();
  }
  const size = h * (polished ? (value >= 10 ? 0.235 : 0.305) : value >= 10 ? 0.255 : 0.31);
  num(
    value,
    x,
    y + h * (big ? (polished ? 0.083 : 0.141) : polished ? 0.01 : 0.066),
    size,
    dark,
    '#fff9efcb',
  );
}
