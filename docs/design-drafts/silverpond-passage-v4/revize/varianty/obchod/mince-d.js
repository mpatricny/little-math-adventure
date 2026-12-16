// Visual placement only. ShopScene keeps the authoritative coin lists,
// denominations, drag events, exact-payment test and return tweens.
export function shopGridD(area, cell, front) {
  const cols = Math.floor(area.width / cell.width), rows = Math.floor(area.height / cell.height);
  const top = area.y - (rows - 1) / 2 * cell.height;
  return Array.from({ length: cols * rows }, (_, i) => {
    const row = Math.floor(i / cols), u = row / Math.max(1, rows - 1);
    const centre = front ? area.x + (front.x - area.x) * u : area.x;
    const pitch = front ? cell.width + (front.width / cols - cell.width) * u : cell.width;
    return {
      x: centre + (i % cols - (cols - 1) / 2) * pitch,
      y: front ? top + (front.y - top) * u : top + row * cell.height
    };
  });
}

export function shopPilesD(coins, capacity) {
  if (coins.length <= capacity) return coins.map(coin => [coin]);
  const groups = new Map();
  for (const coin of coins) {
    const key = coin.coinType.key;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(coin);
  }
  const piles = [...groups.values()];
  if (piles.length > capacity) throw Error('Každý druh platidla potřebuje místo na stole.');
  while (piles.length < capacity) {
    const biggest = piles.reduce((a, b) => a.length >= b.length ? a : b);
    piles.push(biggest.splice(Math.ceil(biggest.length / 2)));
  }
  return piles;
}

// Use a trimmed frame with transparent padding. This keeps both the artwork's
// proportions and Phaser's automatic square hit area on the real draggable.
function fitCoin(coin, side, row) {
  const texture = coin.texture, frame = coin.frame, key = '__shopD_' + coin.coinType.key + '_' + row;
  if (!texture.has(key)) {
    const w = frame.cutWidth, h = frame.cutHeight;
    // Vary the transparent margin with depth, never squash the coin itself
    // or shrink a target close to the back edge of the painting.
    const pad = coin.coinType.key === 'pouch' ? 1.31 : 1.12;
    const box = Math.ceil(Math.max(w, h) * (pad - row * .03));
    texture.add(key, frame.sourceIndex, frame.cutX, frame.cutY, w, h)
      .setTrim(box, box, (box - w) / 2, (box - h) / 2, w, h);
  }
  // ShopScene uses originX/Y for world-space return addresses. Set the
  // actual Phaser display origin before assigning those addresses below.
  coin.setOrigin(0.5).setFrame(key).setDisplaySize(side, side);
}

function nearest(cells, point) {
  const distance = c => (c.x - point.x) ** 2 + (c.y - point.y) ** 2;
  return cells.reduce((a, b) => distance(a) <= distance(b) ? a : b);
}

export function mountShopCoinsD(scene, get, zone, decorate) {
  const cell = zone('coinCell'), desk = shopGridD(zone('walletGrid'), cell, zone('walletFront'));
  const tray = shopGridD(zone('trayGrid'), cell, zone('trayFront')), badges = get('shopPiles');
  const shadows = scene.add.graphics?.();
  if (shadows) get('shopCoinShadows').add(shadows);
  const homes = new Map(), returning = new Set();
  const home = (coin, place) => {
    homes.set(coin, place);
    coin.originX = place.x;
    coin.originY = place.y;
  };
  const paint = (members, place) => {
    if (!members.length) return;
    const top = members.at(-1);
    for (const coin of members) {
      if (returning.has(coin) || scene.draggedCoin === coin) continue;
      fitCoin(coin, cell.width, Math.round((place.y - desk[0].y) / cell.height));
      home(coin, homes.get(coin));
      coin.setPosition(place.x, place.y);
      coin.setVisible(coin === top);
      coin.input.enabled = coin === top;
    }
    if (top !== scene.draggedCoin) {
      const bag = top.coinType.key === 'pouch';
      shadows?.fillStyle(0x301607, .35).fillEllipse(place.x + 2, place.y + (bag ? 20 : 5), bag ? 33 : 39, bag ? 12 : 37);
    }
    if (members.length > 1) {
      const badge = scene.add.text(place.x + cell.width * 0.27, place.y - cell.height * 0.26,
        String(members.length), { resolution: 2, fontFamily: 'Arial, sans-serif', fontSize: '22px',
          fontStyle: 'bold', color: '#fff5c2', stroke: '#281307', strokeThickness: 5 });
      badges.add(badge.setOrigin(0.5));
    }
  };
  const settle = () => {
    badges.removeAll(true);
    shadows?.clear();
    const held = new Map();
    for (const coin of scene.playerCoins) {
      if (returning.has(coin)) continue;
      const place = homes.get(coin);
      if (!held.has(place)) held.set(place, []);
      held.get(place).push(coin);
    }
    for (const [place, coins] of held) paint(coins, place);
    const available = [...tray];
    for (const pile of shopPilesD(scene.paymentCoins, tray.length)) {
      const place = nearest(available, pile[0]);
      available.splice(available.indexOf(place), 1);
      paint(pile, place);
    }
  };
  const spawn = () => {
    homes.clear();
    returning.clear();
    shopPilesD(scene.playerCoins, desk.length).forEach((pile, index) => {
      for (const coin of pile) {
        home(coin, desk[index]);
      }
    });
    settle();
  };
  decorate(scene, 'spawnPlayerCoins', original => () => { original(); spawn(); });
  decorate(scene, 'returnAllCoins', original => () => {
    for (const coin of scene.paymentCoins) {
      returning.add(coin);
      coin.input.enabled = false;
      coin.setVisible(true);
    }
    original();
    settle();
  });
  const afterReturns = () => {
    if (!returning.size || [...returning].some(c => scene.tweens.isTweening(c))) return;
    returning.clear();
    settle();
  };
  const start = (_, coin) => {
    if (homes.has(coin)) {
      coin.setDisplaySize(cell.width * 1.15, cell.height * 1.15);
      settle();
    }
  };
  const release = (_, coin) => {
    if (!homes.has(coin)) return;
    let place = homes.get(coin);
    if (!coin.inPaymentArea && scene.tableArea.getBounds().contains(coin.x, coin.y)) {
      const target = nearest(desk, coin);
      // An absent coin still owns its seat while it is on the payment tray.
      if (![...homes.values()].includes(target)) place = target;
    }
    home(coin, place);
    settle();
  };
  scene.input.on('dragstart', start).on('dragend', release);
  scene.events.on('postupdate', afterReturns);
  scene.events.once('shutdown', () => {
    scene.input.off('dragstart', start).off('dragend', release);
    scene.events.off('postupdate', afterReturns);
  });
  spawn();
}
