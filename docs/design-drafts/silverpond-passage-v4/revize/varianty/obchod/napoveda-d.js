import { fit, contain, lettering, still } from './smalt-d.js';

// The preview uses a ghost on a separate layer. It never becomes a draggable
// object, enters the payment list, or changes the displayed sum.
export function mountShopHintsD(scene, get, zone, decorate) {
  const hint = get('shopCoinDemo'), reply = get('shopFeedback');
  const box = zone('feedbackPlate');
  const reduced = still();
  let dragged = false, demo, feedback;
  const clearDemo = () => {
    demo?.stop();
    demo = undefined;
    hint.removeAll(true);
  };
  const clearFeedback = () => {
    feedback?.stop();
    feedback = undefined;
    reply.setAlpha(1).removeAll(true);
  };

  function showDrag() {
    const movable = piece => piece.visible && piece.input.enabled;
    // Gold reads well even on the warm wood, independent of the selected price.
    // Prefer the tray-side edge so the dotted trail never runs along a row
    // of other coins. Sorting this filtered copy leaves the inventory intact.
    const edge = scene.playerCoins.filter(movable).sort((a, b) => a.x - b.x);
    const coin = edge.find(c => c.coinType.key === 'gold' && c.x < edge[0].x + zone('coinCell').width)
      ?? edge[0];
    if (!coin || dragged || scene.paymentCoins.length || scene.selectedItem?.courier || !scene.selectedItem) return;
    const dx = coin.x - hint.x, dy = coin.y - hint.y;
    const path = scene.add.graphics();
    const ghost = fit(scene.add.image(dx, dy, coin.texture.key, coin.frame.name), zone('coinCell')).setAlpha(.9);
    const yAt = t => dy * (1 - t) - Math.sin(Math.PI * t) * 32;
    path.lineStyle(3, 0xffe79a, .86).strokeCircle(0, 0, ghost.displayWidth * .56);
    path.lineStyle(3, 0xffe79a, .86).strokeCircle(dx, dy, ghost.displayWidth * .46);
    for (let i = 1; i < 10; i++) {
      const t = i / 10;
      path.fillStyle(0x291e14, .8).fillCircle(dx * (1 - t), yAt(t), 4.5 + t * 1.5);
      path.fillStyle(0xffedb5, .98).fillCircle(dx * (1 - t), yAt(t), 2.8 + t * 1.5);
    }
    hint.add([path, ghost]);
    const draw = t => {
      ghost.setPosition(dx * (1 - t), yAt(t));
      hint.setAlpha(Math.min(1, t * 16, (1 - t) * 8));
    };
    draw(reduced ? .6 : 0);
    demo = scene.tweens.addCounter({
      from: 0, to: 1, duration: 1850,
      onUpdate: tween => { if (!reduced) draw(tween.getValue()); },
      onComplete: () => { hint.removeAll(true); demo = undefined; }
    });
  }

  decorate(scene, 'onItemClicked', original => item => {
    clearDemo();
    clearFeedback();
    original(item);
    showDrag();
  });
  const drag = () => {
    dragged = true;
    clearDemo();
    clearFeedback();
  };
  const prep = Object.values(scene.prepButtons);
  for (const { root } of prep) root.on('action', clearDemo);
  scene.input.on('dragstart', drag);
  scene.events.once('shutdown', () => scene.input.off('dragstart', drag));

  // Called before ShopScene returns the coins. Preserve the two amounts
  // visually during the return instead of evaluating or spending them here.
  decorate(scene, 'showMessage', () => (text, color) => {
    clearDemo();
    clearFeedback();
    const item = scene.selectedItem;
    reply.add(fit(scene.add.image(0, 0, 'km-plate'), box));
    if (item && text === 'ŠPATNÁ ČÁSTKA!' && !item.courier) {
      const paid = scene.getPaymentTotal(), price = item.price;
      if (paid === 0) showDrag();
      const number = (x, amount, shade) => contain(
        lettering(scene, x, 0, String(amount), 25, shade, true),
        { width: box.width * .30, height: box.height * .54 });
      const sign = scene.add.graphics();
      const direction = paid < price ? 1 : -1;
      sign.lineStyle(5, 0xffce81).beginPath().moveTo(10 * direction, -10)
        .lineTo(-10 * direction, 0).lineTo(10 * direction, 10).strokePath();
      reply.add([number(-box.width * .235, paid, '#ffb9a1'), sign, number(box.width * .235, price, '#ffe599')]);
    } else if (item && text === 'KOUPENO!') {
      const icon = fit(scene.add.image(-box.width * .23, 0, item.spriteKey, item.iconFrame),
        { width: box.width * .2, height: box.height * .58 });
      const check = scene.add.graphics().setPosition(box.width * .13, 0);
      check.lineStyle(6, 0x9ff9ab).beginPath().moveTo(-16, 0).lineTo(-5, 11).lineTo(16, -12).strokePath();
      reply.add([icon, check]);
    } else {
      reply.add(contain(lettering(scene, 0, 0, text, 19, color),
        { width: box.width * .78, height: box.height * .55 }));
    }
    feedback = scene.tweens.add({ targets: reply, alpha: 0, delay: 2100, duration: 380,
      onComplete: () => { reply.removeAll(true); feedback = undefined; } });
  });
}
