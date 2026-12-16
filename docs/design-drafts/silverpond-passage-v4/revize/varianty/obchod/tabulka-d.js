import { fit } from './smalt-d.js';

// Both long sides of the blackboard are vertical. Their unequal lengths
// determine the vanishing point. Invert this homography per output column,
// so all four baselines follow the same plane, including their glyphs.
export function legendColumn(left, right, t) {
  const height = left.height + t * (right.height - left.height);
  return {
    x: left.x + t * (right.x - left.x),
    y: left.y + t * (right.y - left.y),
    height,
    u: t * right.height / height
  };
}

function drawFront(rows, images, bounds, zone, scale) {
  const sheet = document.createElement('canvas');
  sheet.width = bounds.width * scale;
  sheet.height = bounds.height * scale;
  const ctx = sheet.getContext('2d');
  ctx.scale(scale, scale);
  ctx.translate(bounds.width / 2, 0);
  const coin = zone('legendCoin'), equals = zone('legendEquals'), value = zone('legendValue');
  rows.forEach((text, i) => {
    const y = (i + .5) * bounds.height / rows.length;
    const frame = images[i].frame;
    const factor = Math.min(coin.width / frame.cutWidth, coin.height / frame.cutHeight);
    const w = frame.cutWidth * factor, h = frame.cutHeight * factor;
    ctx.drawImage(frame.source.image, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight,
      coin.x - w / 2, y + coin.y - h / 2, w, h);
    ctx.fillStyle = '#ffedb5';
    for (const delta of [-.5, .25]) {
      ctx.fillRect(equals.x - equals.width / 2, y + equals.y + equals.height * delta, equals.width, equals.height / 4);
    }
    // Render the live native value in its original weight, face and ink.
    const amount = text.text.split('=').pop().trim();
    ctx.fillStyle = text.style.color;
    ctx.font = text.style.fontStyle + ' ' + text.style.fontSize + ' ' + text.style.fontFamily;
    const metrics = ctx.measureText(amount);
    const glyphHeight = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
    const ratio = Math.min(value.width / metrics.width, value.height / glyphHeight, .56);
    ctx.save();
    ctx.translate(value.x, y + value.y);
    ctx.scale(ratio, ratio);
    ctx.fillText(amount, -metrics.width / 2, (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2);
    ctx.restore();
  });
  return sheet;
}

export function mountLegendD(scene, get, zone) {
  const host = get('coinLegendHost'), list = scene.children.list;
  const rows = list.filter(n => n.depth === host.depth && n.type === 'Text' && n.text.includes('='))
    .sort((a, b) => a.y - b.y);
  const pictures = rows.map(row => list.find(n => n.type === 'Image' && n.depth === host.depth && n.y === row.y));
  if (rows.length !== 4 || pictures.some(n => !n)) throw Error('Chybí hodnoty mincí v ShopScene.');
  const nativeCopper = pictures[0];
  const bounds = scene.sceneBuilder.getElementDef('coinLegendHost');
  const left = zone('legendLeft'), right = zone('legendRight');
  const scale = 3, top = Math.min(left.y, right.y);
  const w = (right.x - left.x) * scale, h = (Math.max(left.y + left.height, right.y + right.height) - top) * scale;
  const source = drawFront(rows, pictures, bounds, zone, scale);
  const key = 'shopLegendD', projected = scene.textures.createCanvas(key, w, h);
  // One subpixel-accurate pass per scene, no per-frame mesh or WebGL dependency.
  let start = 0;
  for (let x = 0; x < w; x++) {
    const { u, y, height } = legendColumn(left, right, (x + 1) / w);
    const end = source.width * u;
    projected.context.drawImage(source, start, 0, end - start, source.height, x, (y - top) * scale, 1, height * scale);
    start = end;
  }
  source.width = source.height = 1;
  projected.refresh();
  list.find(n => n.depth === host.depth - 1 && n.type === 'Graphics')?.setVisible(false);
  for (const n of [...rows, ...pictures]) n.setVisible(false);
  const art = scene.add.image(host.x + left.x, host.y + top, key).setName('shopLegendRelations')
    .setOrigin(0, 0).setDepth(host.depth).setScale(1 / scale);
  scene.events.once('shutdown', () => { art.destroy(); scene.textures.remove(key); });
  return (x, y, size) => fit(scene.add.image(x, y, nativeCopper.texture.key, nativeCopper.frame.name),
    { width: size, height: size });
}
