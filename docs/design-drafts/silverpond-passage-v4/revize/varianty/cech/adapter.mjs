// Author preview only. GuildScene still creates the controls, decides which
// actions are available, owns the exam/lesson and handles all navigation.
import layout from './scenes.json' with {type:'json'};
import {composeGuildC, paintBox} from './kompozice.mjs';

export function prepareGuildC(catalog, templates, painting={}) {
  const original=catalog.scenes.GuildScene;
  const back=original.ui.find(el=>el.id==='backButton');
  const template=templates.find(t=>t.id===back?.uiElement?.templateId);
  if (!template) throw new Error('Cech C potřebuje původní šablonu návratu.');
  const dimensions=painting.width && painting.height ? painting : painting.scale>0 ?
    {width:layout.viewport.width/painting.scale,height:layout.viewport.height/painting.scale} : layout.painting;
  const {scene}=composeGuildC(original,layout,template.size,dimensions);
  return {...catalog, scenes:{...catalog.scenes, GuildScene:scene}};
}

const adapted=new WeakSet();
const face='Kamenohrad, Georgia, serif';
function label(text, box, size) {
  if (!text?.text) return;
  text.setFontSize(size);
  const factor=Math.min(1,box.width/Math.max(1,text.width),box.height/Math.max(1,text.height));
  text.setScale(factor);
}

function inscription(text,box,size,ink='#fff2ca') {
  text.setPosition(box.x,box.y).setFontFamily(face).setFontStyle('normal')
    .setColor(ink).setStroke('#170e0a',3).setShadow(0,2,'#130b07',2,false,true);
  label(text,box,size);
}

function cutout(scene,key,box) {
  const image=scene.add.image(box.x,box.y,key);
  return image.setScale(paintBox(box,image).scale);
}

// Keep the native MedievalActionButton. Its callbacks, press cancellation,
// shadow, moving surface and glint are shared with the rest of the game.
function enamel(scene,root,host,key,region,size) {
  if (!root || !scene.textures.exists(key)) return;
  const [shadow,surface]=root.list;
  const [frame,highlight]=surface.list;
  const text=surface.list.find(node=>node.type==='Text');
  const plate={...host,x:0,y:0};
  for (const layer of [shadow,frame,highlight])
    for (const part of layer.list) part.setVisible(false);
  // The cutout already contains the icon. Old icon crossfades run out of sight.
  for (const node of surface.list) if (node.type==='Image') node.setVisible(false);
  frame.add(cutout(scene,key,plate));
  // Canvas does not support tintFill. A second full-colour copy would show
  // underneath the moving edge, so use only the painted bevel in that case.
  if (scene.game.renderer.gl) shadow.add(cutout(scene,key,plate).setTintFill(0x000000));
  if (root.input?.enabled) {
    const glint=cutout(scene,key,plate);
    highlight.add(glint.setCrop(0,0,Math.round(glint.width*.30),glint.height).setBlendMode('ADD'));
  }
  inscription(text,region,size);
}

function buttons(scene,at,host,together) {
  const action=h=>at(h,'Container',node=>node.list[1]?.list?.some(child=>child.type==='Text'));
  for (const [id,key] of [['learningButtonHost','km-map'],['dailyProgressButtonHost','km-calendar']]) {
    const h=host(id);
    enamel(scene,action(h),h,key,h.data.regions.label,22);
  }
  const h=host('challengeActionHost'),button=action(h);
  if (!button) return;
  const ready=!!button.input?.enabled;
  if (!ready) {
    // This is a status strip, never a second way to start a co-op exam.
    button.setAlpha(.92);
    if (together) button.list[1].list.find(child=>child.type==='Text').setText('Automaticky');
  }
  enamel(scene,button,h,ready?'km-exam':'km-plate',
    ready?h.data.regions.ready:h.data.regions.locked,ready?22:17);
}

function lift(hit,surface,before=()=>{}) {
  const shift=y=>{before(y);surface.setY(y)};
  hit.on('pointerover',()=>shift(-2));
  hit.on('pointerdown',()=>shift(2));
  for (const event of ['pointerout','pointerupoutside','pointerup']) hit.on(event,()=>shift(0));
}

function backButton(scene) {
  const button=scene.sceneBuilder.get('backButton');
  const hit=button?.list.find(child=>child.input?.enabled);
  if (!hit || !scene.textures.exists('km-back')) return;
  // The original template binds navigation to its image. A zero crop stops
  // that image from drawing without hiding or resizing its interactive layer.
  hit.setCrop(0,0,0,0);
  for (const child of button.list) if (child!==hit) child.setVisible(false);
  const medal=cutout(scene,'km-back',{x:0,y:0,width:button.width,height:button.height});
  button.add(medal);
  lift(hit,medal);
}

// Keep the original interactive rectangle with its native player swap and
// restart. All visible pieces move together inside its stationary touch area.
function playerSwitch(scene,box,host) {
  if (!box) return;
  const [background,identity,hit,arrow]=box.list;
  if (!hit?.input || !scene.textures.exists('km-switch')) return;
  const {identity:player,seal}=host.data.regions;
  const plate=cutout(scene,'km-switch',{...host,x:0,y:0});
  // Profile appearance numbers can differ from the two local playing slots.
  const second=scene.gameState.getActiveSlotIndex()===1;
  const token=cutout(scene,second?'km-moon':'km-sun',seal);
  box.setSize(host.width,host.height).setDepth(host.depth);
  background.setVisible(false);
  hit.setPosition(0,0).setSize(host.width,host.height).setStrokeStyle();
  hit.input.cursor='pointer';
  hit.setFillStyle(0,0);
  arrow.setVisible(false);
  identity.setText(scene.gameState.getPlayer().name);
  inscription(identity,player,20,second?'#efe4ff':'#ffeba0');
  box.remove(identity);
  const surface=scene.add.container(0,0,[plate,token,identity]);
  box.add(surface);
  lift(hit,surface,()=>hit.setFillStyle(0,0));
}

function arch(scene,at,host) {
  const labelHost=host('catacombLabelHost');
  const sign=at(labelHost,'Container',node=>node.input?.enabled);
  if (sign) {
    sign.setName('guildCPaw');
    const {title,status,paw}=labelHost.data.regions;
    const [name,hint]=sign.list;
    inscription(name,title,19);
    // The existing status follows the live availability and hover tween.
    hint.setPosition(status.x,status.y);
    label(hint,status,14);
    if (scene.textures.exists('km-paw')) {
      const mark=cutout(scene,'km-paw',paw);
      const pulse=cutout(scene,'km-paw',paw).setBlendMode('ADD').setAlpha(0);
      sign.remove([name,hint]);
      const surface=scene.add.container(0,0,[mark,pulse,name,hint]);
      sign.add(surface);
      // Only the surface lifts. Preserve GuildHallUI's glow, live hint and click.
      lift(sign,surface,y=>{
        scene.tweens.killTweensOf(sign);
        sign.setAlpha(y===0 ? .94 : 1);
      });
      const notice=scene.children.getByName('catacombTrialReady');
      if (notice) {
        const sync=()=>pulse.setAlpha(notice.visible ? (1-notice.alpha)*.72 : 0);
        scene.events.on('postupdate',sync);
        scene.events.once('shutdown',()=>scene.events.off('postupdate',sync));
      }
    }
  }
  const door=scene.children.getByName('catacombDoorway');
  // Keep the original availability cue and touch response. The silverpond
  // glow is very wide for a stone arch and would obscure the cave painting.
  const archWidth=host('catacombDoorHost').width;
  for (const key of ['waterGlow','waterHoverGlow']) {
    const glow=door?.getData(key);
    if (!glow) continue;
    for (const image of glow.list) {
      if (image.displayWidth>archWidth*.5)
        image.setAlpha(image.alpha*(key==='waterGlow' ? .16 : .34));
    }
  }
}

function teamPanel(scene,byName,panel) {
  const {sun,moon,title,path}=panel.data.together;
  const absolute=region=>({...region,x:panel.x+region.x,y:panel.y+region.y});
  for (const [key,region] of [['km-sun',sun],['km-moon',moon]])
    cutout(scene,key,absolute(region)).setDepth(panel.depth);
  byName('challengeKind').setVisible(false);
  const heading=byName('challengeTitle').setText('Společně');
  inscription(heading,absolute(title),24);
  const preview=byName('challengePreview').setPosition(panel.x+path.x,panel.y+path.y);
  label(preview,path,37);
}

export function mountGuildC(scene) {
  const byName=id=>scene.children.getByName(id);
  const left=byName('nextExamProgressPanel');
  if (!left || adapted.has(left)) return;
  const host=id=>scene.sceneBuilder.getElementDef(id);
  const at=(h,type,match=()=>true)=>scene.children.list.find(node=>
    node.type===type && node.x===h.x && node.y===h.y && node.depth===h.depth && match(node));
  // Hide only the flat backings. Never hide the moving progress bar or fill,
  // the live percentages, the availability flag or the actual action button.
  left.setVisible(false);
  at(host('challengePanelHost'),'Rectangle')?.setVisible(false);
  const coop=byName('coopSwitch');
  for (const [id,size,heading] of [
    ['nextExamTitle',20,true],['nextExamTarget',27],['nextExamValue',28],
    ['challengeKind',19,true],['challengeTitle',22,true],['challengePreview',32],['challengeRequirement',22]
  ]) {
    const text=byName(id),box=host(id+'Host');
    if (!text?.text) continue;
    const relations=/^\s*<\s*=\s*>\s*$/.test(text?.text);
    if (heading && !/[0-9+×÷=<>−]/u.test(text.text)) inscription(text,box,size,text.style.color);
    else label(text,box,relations?46:size);
  }
  if (coop) teamPanel(scene,byName,host('challengePanelHost'));
  const books=host('archiveBooksHost');
  if (scene.textures.exists('km-books')) cutout(scene,'km-books',books).setDepth(books.depth);
  buttons(scene,at,host,!!coop);
  backButton(scene);
  arch(scene,at,host);
  playerSwitch(scene,coop,host('coopSwitchHost'));
  adapted.add(left);
}
