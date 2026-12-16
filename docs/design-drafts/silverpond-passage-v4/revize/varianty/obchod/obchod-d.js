// Isolated K02 review. The live controls, prices, balances and purchases are
// owned by ShopScene. All measurements here refer to the 16:9 D painting.
import draft from './scenes.json' with { type: 'json' };
import { getShopEquipment } from '../../../../../../src/systems/ShopCatalog.ts';
import { mountLegendD } from './tabulka-d.js';
import { fit, contain, lettering, title, mountClerkD, mountEnamelD } from './smalt-d.js';
import { mountShopHintsD } from './napoveda-d.js';
import { mountShopCoinsD } from './mince-d.js';

const plan = draft.scenes.ShopSceneD;
const slotIds = plan.elements.filter(e => e.id.startsWith('item-container')).map(e => e.id);

export function prepareShopD(scenes, _templates, art) {
  const copy = structuredClone(scenes);
  const shop = copy.scenes.ShopScene;
  const scale = art.scale ?? Math.min(plan.viewport.width / art.width, plan.viewport.height / art.height);
  if (!Number.isFinite(scale) || scale <= 0) throw Error('Chybí rozměry zbrojnice D.');
  for (const group of ['elements', 'ui']) {
    const nodes = shop[group] = shop[group].filter(e => !plan.omit.includes(e.id));
    for (const spec of plan[group]) {
      const { id } = spec;
      let node = nodes.find(n => n.id === id);
      if (!node) {
        if (slotIds.includes(id)) node = { ...nodes.find(n => n.id === 'item-container'), id };
        else if (id === 'deskClerk') node = { id, asset: 'misc.armorer' };
        else if (spec.asset) node = { id };
        else throw Error('Chybí prvek obchodu D – ' + id);
        nodes.push(node);
      }
      Object.assign(node, spec);
      if (id === 'new-shop-bg' || id === 'deskClerk' || slotIds.includes(id) || spec.asset) {
        for (const key of ['scaleX', 'scaleY', 'scale', 'width', 'height']) delete node[key];
      }
      if (id === 'new-shop-bg') node.scale = scale;
    }
  }
  for (const spec of plan.markers) {
    const marker = shop.markers.find(n => n.name === spec.name);
    if (!marker) throw Error('Chybí platební oblast – ' + spec.name);
    Object.assign(marker, spec);
  }
  const names = new Set(plan.zones.map(z => z.id));
  shop.zones = [...(shop.zones ?? []).filter(z => !names.has(z.id)), ...structuredClone(plan.zones)];
  return copy;
}

// Phaser reuses the scene instance when the active player changes.
function decorate(scene, method, replacement) {
  const own = Object.hasOwn(scene, method);
  const previous = scene[method];
  scene[method] = replacement(previous.bind(scene));
  scene.events.once('shutdown', () => {
    if (own) scene[method] = previous;
    else delete scene[method];
  });
}

// ShopScene itself decides which offers are live and eligible. Keep these
// same six catalog slots after a purchase. Obsolete gear is only a dimmed,
// non-interactive record. A check identifies exactly the equipped piece.
export function shelfItemsD(items, city) {
  return ['weapon', 'shield'].flatMap(type => {
    const group = getShopEquipment(items, city, type);
    if (group.length !== 3) throw Error('V nabídce Kamenohradu chybí výstroj – ' + type);
    return group;
  });
}

function mountShelf(scene, get, zone, copper) {
  const hit = zone('slotBounds'), iconBounds = zone('slotIcon');
  const cost = zone('slotPrice'), power = zone('slotPower');
  const titles = ['shop-label', 'shop-label_1'].map(id => {
    const host = get(id);
    const native = scene.children.list.find(n => n.type === 'Text' && n.x === host.x && n.y === host.y);
    const original = native.text;
    native.setVisible(false);
    const text = lettering(scene, host.x, host.y, original, 26, '#fff7d3').setDepth(host.depth + 1)
      .setPadding(6).setShadow(0, 0, 'rgba(255, 186, 73, .86)', 7, true, true);
    contain(text, zone('shelfName'));
    return { text, original };
  });
  for (const id of slotIds) {
    // Phaser's transparent built-in frame preserves the original pointer
    // handlers. setTexture also updates its automatic hit area.
    get(id).setTexture('__DEFAULT').setDisplaySize(hit.width, hit.height);
  }
  const tick = zone('slotTick');
  const cards = shelfItemsD(scene.allItems, scene.cityId).map((item, index) => {
    const slot = get(slotIds[index]);
    const { x, y, depth } = slot;
    const icon = scene.itemIcons.get(item.id);
    if (icon) fit(icon.setPosition(x + iconBounds.x, y + iconBounds.y), iconBounds);
    const stats = lettering(scene, x + power.x, y + power.y, strength(item), 19, '#b8f5fe', true);
    const coin = copper(x + cost.x - 19, y + cost.y, 26);
    const price = lettering(scene, x + cost.x + 10, y + cost.y, String(item.price), 17);
    const check = scene.add.graphics().setPosition(x + tick.x, y + tick.y);
    check.lineStyle(5, 0x84f5b5, 1).beginPath().moveTo(-tick.width / 2, 0)
      .lineTo(-3, tick.height / 2 - 2).lineTo(tick.width / 2, -tick.height / 2).strokePath();
    for (const obj of [stats, coin, price, check]) obj.setDepth(depth + 2);
    return { item, slot, icon, stats, coin, price, check };
  });
  let hovering = null;
  const paint = () => {
    for (const card of cards) {
      const { item, slot, icon, stats, coin, price, check } = card;
      const live = scene.itemIcons.has(item.id);
      coin.setVisible(live);
      price.setVisible(live);
      check.setVisible(!live && scene.isItemOwned(item));
      if (!live) {
        slot.disableInteractive();
        if (!card.kept) {
          const image = scene.add.image(slot.x + iconBounds.x, slot.y + iconBounds.y, item.spriteKey, item.iconFrame);
          card.kept = fit(image, iconBounds).setDepth(slot.depth + 1);
        }
        const alpha = check.visible ? .85 : .4;
        card.kept.setAlpha(alpha);
        stats.setAlpha(alpha);
        continue;
      }
      const selected = scene.selectedItem?.id === item.id;
      if (selected || hovering === item.id) icon?.setTint(0xffe0a3);
      else icon?.clearTint();
      price.setColor(selected ? '#aefaae' : '#ffefbe');
    }
  };
  // The original floating tooltip would cover preparation. Keep the name
  // on the shelf header, the power and price permanently in each niche.
  decorate(scene, 'createTooltip', () => item => {
    if (!scene.itemIcons.has(item.id)) return;
    hovering = item.id;
    const { text } = titles[item.type === 'weapon' ? 0 : 1];
    contain(text.setFontSize(17).setText(item.name), zone('shelfName'));
    paint();
  });
  decorate(scene, 'destroyTooltip', () => () => {
    hovering = null;
    for (const { text, original } of titles) contain(text.setFontSize(26).setText(original), zone('shelfName'));
    paint();
  });
  decorate(scene, 'completePurchase', original => () => { original(); scene.destroyTooltip(); });
  paint();
}

function strength(item) {
  return '+' + (item.type === 'weapon' ? item.damageMultiplier ?? item.attackBonus : item.blockPower ?? item.blockAttempts);
}

function mountSale(scene, get, zone, copper) {
  const panel = scene.purchasePanel;
  panel.list.find(n => n.type === 'Rectangle')?.setVisible(false);
  const name = panel.getData('nameText'), price = panel.getData('priceText'), icon = panel.getData('itemIcon');
  const iconBox = zone('chosenIcon'), coinBox = zone('chosenCoin'), powerBox = zone('chosenPower');
  const coin = copper(coinBox.x, coinBox.y, coinBox.width);
  const power = lettering(scene, powerBox.x, powerBox.y, '', 24, '#bcf5ff', true);
  panel.add([coin, power]);
  const position = (text, id, size) => {
    const anchor = get(id);
    title(text, size).setPosition(anchor.x - panel.x, anchor.y - panel.y);
  };
  position(name, 'purchaseName', 21);
  position(price, 'purchasePrice', 25);
  decorate(scene, 'updatePurchasePanel', original => () => {
    original();
    const item = scene.selectedItem;
    if (!item) return;
    fit(icon.setPosition(iconBox.x, iconBox.y), iconBox);
    contain(name.setText(item.name), zone('chosenName'));
    price.setText(String(item.price)).setColor('#ffe29a');
    contain(price.setFontSize(item.courier ? 15 : 25), zone('chosenPrice'));
    coin.setVisible(!item.courier);
    power.setText(strength(item));
  });
  const payment = get('labelPayment'), total = get('labelTotal'), holder = get('shopTotalCoin');
  get('shopTotalPlate').add(fit(scene.add.image(0, 0, 'km-plate'), zone('totalPlate')));
  contain(title(payment, 20).setText('Platba'), zone('paymentCaption'));
  title(total, 23);
  holder.add(copper(0, 0, 28));
  const refresh = () => contain(total.setText(String(scene.getPaymentTotal())), zone('paymentSum'));
  decorate(scene, 'updatePaymentTotal', original => () => { original(); refresh(); });
  refresh();
}

export function mountShopD(scene) {
  const get = id => scene.sceneBuilder.get(id);
  const zone = id => scene.sceneBuilder.getZone(id);
  mountClerkD(scene, get, zone);
  const copper = mountLegendD(scene, get, zone);
  mountEnamelD(scene, get, zone, decorate);
  mountShelf(scene, get, zone, copper);
  mountSale(scene, get, zone, copper);
  mountShopCoinsD(scene, get, zone, decorate);
  mountShopHintsD(scene, get, zone, decorate);
}
