// The generated enamel is only a skin. ShopScene owns every action and state.
const family = 'Kamenohrad, Georgia, serif';
export const still = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function fit(image, { width, height }) {
  return image.setScale(Math.min(width / image.frame.realWidth, height / image.frame.realHeight));
}

export function contain(text, bounds) {
  return text.setScale(Math.min(1, bounds.width / Math.max(1, text.width), bounds.height / Math.max(1, text.height)));
}

export function lettering(scene, x, y, text, size, color = '#ffefbe', math = false) {
  return scene.add.text(x, y, text, {
    fontFamily: math ? 'Arial, sans-serif' : family, fontStyle: math ? 'bold' : 'normal',
    fontSize: size + 'px', resolution: 2, color, stroke: '#281509', strokeThickness: 3
  }).setOrigin(0.5);
}

export function title(text, size, color = '#ffefbe') {
  return text.setFontFamily(family).setFontStyle('normal').setFontSize(size).setOrigin(.5)
    .setColor(color).setStroke('#281509', 3);
}

function enamel(scene, target, key, box, size) {
  const rim = fit(scene.add.image(0, 0, key), box);
  const label = lettering(scene, rim.displayWidth * .143, 0, '', size);
  target.add([rim, label]);
  const safe = { width: rim.displayWidth * .54, height: rim.displayHeight * .52 };
  return value => contain(label.setText(value), safe);
}

// Preserve the native automatic rectangular hit area, button events, pressed
// offset and disabled states. Only the surface, moving shadow and lit rim change.
function skinAction(scene, root, key, bounds, size) {
  const [shadow, surface] = root.list;
  const [, highlight, sheen] = surface.list;
  root.setSize(bounds.width, bounds.height);
  root.input?.hitArea.setSize(bounds.width, bounds.height);
  for (const n of surface.list) if (n !== highlight && n !== sheen) n.setVisible(false);
  for (const layer of [shadow, highlight]) {
    for (const n of layer.list) n.setVisible(false);
    if (layer === shadow && !scene.game.renderer.gl) continue;
    const art = fit(scene.add.image(0, 0, key), bounds);
    layer.add(layer === shadow ? art.setTintFill(0x160b08) : art.setBlendMode('ADD'));
  }
  // Keep the original label alive for ShopScene's preparation-state updates.
  const setLabel = enamel(scene, surface, key, bounds, size);
  surface.bringToTop(highlight).bringToTop(sheen);
  return setLabel;
}

function mountSwitch(scene, get, zone) {
  const root = scene.children.getByName('coopSwitch');
  if (!root) return;
  const host = get('counter'), owner = zone('ownerName'), action = zone('ownerSwitch');
  root.setPosition(host.x, host.y).setDepth(host.depth);
  const [panel, name, button, label] = root.list;
  panel.setVisible(false);
  const mark = zone('ownerBadge');
  const second = scene.gameState.getActiveSlotIndex() === 1;
  const badge = fit(scene.add.image(mark.x, mark.y, second ? 'km-moon' : 'km-sun'), mark);
  name.setText(scene.gameState.getPlayer().name).setPosition(owner.x, owner.y);
  contain(title(name, 20, second ? '#efe4ff' : '#ffeba0'), owner);
  // Keep CoopSwitchUI's real rectangle and owner callback in the display list.
  button.setPosition(action.x, action.y).setDisplaySize(action.width, action.height);
  button.setFillStyle().setStrokeStyle();
  label.setVisible(false);
  // Match the guild: one target for the arrows, day/night seal and actual player.
  const rail = fit(scene.add.image(0, 0, 'km-switch'), action);
  root.remove(name);
  const surface = scene.add.container(action.x, action.y, [rail, badge, name]).setName('shopSwitchRail');
  root.add(surface);
  for (const [event, down] of Object.entries({ pointerover: -2, pointerout: 0, pointerdown: 2, pointerup: 0, pointerupoutside: 0 })) {
    button.on(event, () => {
      button.setFillStyle();
      surface.y = action.y + down;
    });
  }
}

export function mountEnamelD(scene, get, zone, decorate) {
  // Leave the native Back button and money/mana template entirely intact.
  const labels = ['sword', 'shield'].map(kind => {
    const button = scene.prepButtons[kind];
    const set = skinAction(scene, button.root, 'km-' + kind, zone('prepButton'), 21);
    return () => {
      const owned = button.root.alpha === 1;
      const label = button.enabled ? kind === 'sword' ? 'Nabrousit' : 'Nabít štít'
        : owned ? 'Připraveno' : kind === 'sword' ? 'Kup meč' : 'Kup štít';
      set(label).setColor(owned && !button.enabled ? '#bcffcd' : '#fff1c8');
    };
  });
  const refresh = () => labels.forEach(draw => draw());
  decorate(scene, 'refreshPreparationUi', original => () => { original(); refresh(); });
  refresh();
  const buy = scene.children.getByName('medievalBuyButton');
  skinAction(scene, buy, 'km-buy', zone('buyButton'), 41)('Koupit');
  mountSwitch(scene, get, zone);
}

export function mountClerkD(scene, get, zone) {
  const clerk = get('deskClerk');
  // Anchor the body well below the painted counter edge. The tabletop's
  // front layer occludes the sleeves, including their original alpha crop.
  fit(clerk.setOrigin(.5, 1), zone('clerkBounds'));
  const anchor = get('clerkShadow'), box = zone('clerkContact');
  const contact = scene.add.graphics();
  for (let i = 1; i <= 8; i++) {
    contact.fillStyle(0x29130b, .048).fillEllipse(box.x, box.y, box.width * (.64 + .045 * i), box.height * i / 8);
  }
  anchor.add(contact);
}
