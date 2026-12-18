// Node-only checks. No Phaser instance, profile, browser, server or bundle.
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { prepareShopD, shelfItemsD } from './obchod-d.js';
import { legendColumn } from './tabulka-d.js';

const data = file => JSON.parse(readFileSync(new URL('../../../../../../public/assets/data/' + file, import.meta.url)));
const original = data('scenes.json').scenes.ShopScene;
const templates = data('ui-element-templates.json').templates;
const prepare = (shop, art = { width: 2720, height: 1530 }) =>
  prepareShopD({ scenes: { ShopScene: shop } }, templates, art).scenes.ShopScene;
const layout = prepare(original);
const zone = id => layout.zones.find(z => z.id === id);

test('Back and resources have the production templates, scale, events and text', () => {
  const presentation = ({ x, y, depth, ...template }) => template;
  for (const id of ['Back button', 'money mana']) {
    const native = original.ui.find(n => n.id === id), local = layout.ui.find(n => n.id === id);
    assert.deepEqual(presentation(local), presentation(native));
  }
});

test('The six niches follow actual shop catalog tiers even after the player changes', () => {
  const local = ['weapon', 'shield'].flatMap(type =>
    [7, 8, 9].map(tier => ({ shopCity: 'kamenohrad', type, tier })));
  const list = [...local, { shopCity: 'silverpond', type: 'weapon', tier: 6 }].reverse();
  assert.deepEqual(shelfItemsD(list, 'kamenohrad'), local);
  assert.throws(() => shelfItemsD(list.slice(2), 'kamenohrad'), /chybí výstroj/);
});

test('The slate projects all corners and all four rows onto the painted rails', () => {
  const host = layout.elements.find(e => e.id === 'coinLegendHost');
  const column = t => legendColumn(zone('legendLeft'), zone('legendRight'), t);
  const corners = [column(0), column(1)].map(p => [host.x + p.x, host.y + p.y, host.y + p.y + p.height]);
  assert.deepEqual(corners, [[1130, 102, 329], [1224, 69, 341]]);
  assert.equal(column(0).u, 0);
  assert.equal(column(1).u, 1);
  assert(column(.5).u > .54);
  for (const [i, v] of [.125, .375, .625, .875].entries()) {
    const y = t => column(t).y + v * column(t).height;
    const dy = y(1) - y(0);
    assert.equal(dy, [-27.375, -16.125, -4.875, 6.375][i]);
    assert.equal(y(.5), (y(0) + y(1)) / 2);
  }
});

test('The real clerk silhouette extends behind the counter across both sleeves', async () => {
  const { default: sharp } = await import('sharp');
  const clerk = layout.elements.find(e => e.id === 'deskClerk'), bounds = zone('clerkBounds');
  const board = JSON.parse(readFileSync(new URL('../dilny/scenes.json', import.meta.url))).shop.elements
    .find(e => e.id === 'tableTop');
  assert(clerk.depth < board.depth);
  const { data: alpha, info } = await sharp(readFileSync(new URL('../../../pribeh/soucastky/armorer.webp', import.meta.url)))
    .ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
  const scale = Math.min(bounds.width / info.width, bounds.height / info.height);
  const at = (x, y) => alpha[Math.floor((y - clerk.y) / scale + info.height) * info.width
    + Math.floor((x - clerk.x) / scale + info.width / 2)];
  for (const x of [761, 805, 866, 923, 975]) for (const y of [407, 412, 418]) {
    assert(at(x, y) > 200, 'Gap at ' + [x, y].join(','));
  }
});

test('Both source layouts preserve native controls, modal hosts and item order', () => {
  const b = structuredClone(original);
  b.elements = b.elements.filter(n => !['item-container-4', 'item-container-5'].includes(n.id));
  b.elements.push({ id: 'deskClerk', asset: 'misc.armorer' }, { id: 'counter', asset: 'ui.containers.empty' });
  for (const source of [b, original]) {
    const snapshot = structuredClone(source);
    const d = prepare(source);
    assert.deepEqual(source, snapshot);
    assert.deepEqual(prepare(d, { scale: 1280 / 2720 }), d);
    assert.deepEqual(d.ui.find(n => n.id === 'Back button').events, { click: 'onBack' });
    const overlay = n => n.id.startsWith('prepOverlay');
    assert.deepEqual(d.elements.filter(overlay), original.elements.filter(overlay));
    const slots = d.elements.filter(n => n.id.startsWith('item-container')).sort((a, b) => a.x - b.x);
    assert.deepEqual(slots.map(n => n.id), ['item-container', 'item-container-1', 'item-container-4',
      'item-container-2', 'item-container-3', 'item-container-5']);
    for (let i = 1; i < slots.length; i++) assert(slots[i].x - slots[i - 1].x >= zone('slotBounds').width);
    for (const id of ['slotBounds', 'ownerSwitch', 'buyButton']) {
      const { width, height } = zone(id);
      assert(Math.min(width, height) * 912 / 1280 >= 44);
    }
  }
});

test('All four stable touch targets sit entirely inside their receiving markers in every city', () => {
  for (const shop of [original, layout]) {
    const buy = shop.elements.find(node => node.id === 'buyButtonHost');
    const boxes = [buy];
    for (const [id, name] of [['shopWalletCoins', 'marker-3'], ['shopTrayCoins', 'marker-2']]) {
      const area = shop.markers.find(m => m.name === name);
      const row = shop.elements.find(node => node.id === id);
      const pitch = row.width / 4, side = Math.min(row.height, pitch);
      assert(side / 2 >= 44); // 640 × 360 CSS pixels.
      for (let i = 0; i < 4; i++) {
        const x = row.x + (i - 1.5) * pitch, y = row.y;
        assert(x - side / 2 >= area.x && x + side / 2 <= area.x + area.width);
        assert(y - side / 2 >= area.y && y + side / 2 <= area.y + area.height);
        for (const other of boxes) {
          assert(Math.abs(x - other.x) * 2 >= side + other.width || Math.abs(y - other.y) * 2 >= side + other.height);
        }
        boxes.push({x, y, width:side, height:side});
      }
    }
  }
});

test('Enamel, owner, prices and feedback reserve distinct regions at tablet scale', () => {
  const host = id => [...layout.elements, ...layout.ui].find(e => e.id === id);
  const boxes = [];
  function add(id, bounds, isButton = false) {
    const origin = host(id), box = zone(bounds);
    const rect = { x: origin.x + box.x, y: origin.y + box.y, w: box.width, h: box.height, id: bounds };
    if (isButton) assert(Math.min(rect.w, rect.h) * 912 / 1280 >= 44);
    assert(rect.x - rect.w / 2 >= 0 && rect.x + rect.w / 2 <= 1280);
    assert(rect.y - rect.h / 2 >= 0 && rect.y + rect.h / 2 <= 720);
    for (const r of boxes) {
      assert(Math.abs(rect.x - r.x) * 2 >= rect.w + r.w || Math.abs(rect.y - r.y) * 2 >= rect.h + r.h,
        rect.id + ' overlaps ' + r.id);
    }
    boxes.push(rect);
  }
  for (const def of layout.elements.filter(n => n.id.startsWith('item-container'))) add(def.id, 'slotBounds', true);
  for (const id of ['swordPrepHost', 'shieldPrepHost']) add(id, 'prepButton', true);
  add('counter', 'ownerSwitch', true);
  const action = zone('ownerSwitch'), name = zone('ownerName'), mark = zone('ownerBadge');
  assert(mark.x - mark.width / 2 >= -action.width * .2);
  assert(mark.x + mark.width / 2 <= name.x - name.width / 2);
  assert(name.x + name.width / 2 <= action.width * .41);
  add('buyButtonHost', 'buyButton', true);
  add('Back button', 'backButton', true);
  add('purchasePanel', 'chosenIcon');
  add('purchasePanel', 'chosenCoin');
  add('purchasePanel', 'chosenPower');
  add('purchasePrice', 'chosenPrice');
  add('purchaseName', 'chosenName');
  add('shopFeedback', 'feedbackPlate');
  add('shopTotalPlate', 'totalPlate');
  add('money mana', 'resourcePlate');
});

// Ghost cancellation, taps, refunds and purchases are exercised on the built K02 room
// in e2e/shop/shop-touch.spec.ts. Overflow is covered by ShopPayment.test.ts.
