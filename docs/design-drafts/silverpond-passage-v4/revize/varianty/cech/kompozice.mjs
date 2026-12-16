// Composition C is an authoring input. It never mounts a game, opens a save
// or changes the live GuildScene. Use the same tables as the isolated preview.
const groups = {
  nextExamProgressHost: ['nextExamTitleHost', 'nextExamBarHost', 'nextExamTargetHost', 'nextExamValueHost'],
  challengePanelHost: ['challengeKindHost', 'challengeTitleHost', 'challengePreviewHost', 'challengeRequirementHost']
};
const controls = ['backButton', 'silverpondQuestZyxHitHost', 'zyxPathsHost', 'challengeActionHost',
  'catacombDoorHost', 'catacombLabelHost', 'learningButtonHost', 'dailyProgressButtonHost', 'coopSwitchHost'];
const check = (condition, message) => { if (!condition) throw new RangeError(message) };
const bounds = ({x, y, width, height}) => ({
  left:x-width/2, top:y-height/2, right:x+width/2, bottom:y+height/2
});

function inspect(rects, {width, height}) {
  const size = ({width:w, height:h}) => Number.isFinite(w+h) && w>0 && h>0;
  const fits = (outer, inner) => {
    const a=bounds(outer), b=bounds(inner);
    return size(inner) && b.left>=a.left && b.right<=a.right && b.top>=a.top && b.bottom<=a.bottom;
  };
  const disjoint = (ids,boxes=rects) => ids.forEach((id,i) => {
    const a=bounds(boxes[id]);
    for (const other of ids.slice(0,i)) {
      const b=bounds(boxes[other]);
      check(a.left>=b.right || a.right<=b.left || a.top>=b.bottom || a.bottom<=b.top,
        'Překrytí '+id+' a '+other);
    }
  });
  const canvas={x:width/2, y:height/2, width, height};
  const areas=[...controls, ...Object.keys(groups), 'toastHost', 'archiveBooksHost'];
  for (const id of areas) {
    check(fits(canvas,rects[id]),'Mimo záběr '+id);
  }
  for (const [panel,ids] of Object.entries(groups)) {
    for (const id of ids) check(fits(rects[panel],rects[id]),'Mimo desku '+id);
    disjoint(ids);
  }
  disjoint(areas);
  for (const id of ['coopSwitchHost','challengePanelHost','catacombLabelHost',
    'challengeActionHost','learningButtonHost','dailyProgressButtonHost']) {
    const host=rects[id], local={...host,x:0,y:0};
    const boxes=host.data.together ?? host.data.regions;
    for (const [part,box] of Object.entries(boxes))
      check(fits(local,box),'Mimo kotvu '+id+' / '+part);
    // The enabled and locked exam labels replace one another.
    if (id!=='challengeActionHost') disjoint(Object.keys(boxes),boxes);
  }
}

// Pass just scenes.GuildScene and the editor's backButton template size.
// Texture and overlay dictionaries remain owned by the original loader.
export function composeGuildC(original, layout, backSize, painting=layout.viewport) {
  const scene=structuredClone(original);
  const {width:w, height:h}=layout.viewport;
  const {width,height}=painting;
  check(Number.isFinite(width+height) && width>0 && height>0,'Rozměry malby');
  const scale=Math.min(w/width, h/height);
  const rects={};
  for (const group of ['elements','ui']) {
    scene[group]=scene[group].filter(e=>!e.id.startsWith('manaSpring'));
    for (const patch of layout[group]) {
      let el=scene[group].find(v=>v.id===patch.id);
      if (!el && group==='elements' && patch.asset==='ui.containers.empty') {
        el={};
        scene.elements.push(el);
      }
      check(el && !rects[patch.id],'Chybějící nebo duplicitní kotva '+patch.id);
      Object.assign(el,structuredClone(patch));
      if (el.id==='interior') {
        delete el.width; delete el.height; delete el.scaleX; delete el.scaleY;
        el.scale=scale;
      }
      rects[el.id]=structuredClone(el);
    }
  }
  Object.assign(rects.interior,{width:width*scale,height:height*scale});
  const backScale=rects.backButton.scale ?? 1;
  Object.assign(rects.backButton,{width:backSize.w*backScale,height:backSize.h*backScale});
  inspect(rects,layout.viewport);
  const layers=layout.artwork.map(layer=>{
    const host=rects[layer.host];
    check(host && host.width>0 && host.height>0,'Chybí vrstva '+layer.host);
    return {...structuredClone(layer),slot:host};
  });
  return {scene,rects,layers};
}

// A cutout needs the pivot and margins of its full original canvas. Never
// stretch a complete button or move the hit area with a hovering surface.
export function paintBox(slot, image) {
  check(image.width>0 && image.height>0,'Rozměry vrstvy');
  const scale=Math.min(slot.width/image.width,slot.height/image.height);
  return {x:slot.x,y:slot.y,depth:slot.depth,scale,
    width:image.width*scale,height:image.height*scale};
}
