import { teachingHand } from './TeachingHand';
import { NumberEntry, keys, previewStone as basePreview, type PadKey } from './number-pad';
import { lakeHabitat, type LakeHabitatLayout } from './lake/home.js';
import { drawHabitat } from './habitat';
import {
  evaluateNumberWeb,
  WEB_TEMPLATES,
  type WebNode,
  type NumberWebPuzzle,
} from '../../systems/puzzles/NumberWeb';
import {
  RITUAL_ROUNDS,
  webTurn,
  markNumberWebAssisted,
  setNumberWebAnswer,
  type NumberWebRound,
} from '../../systems/puzzles/NumberWebSession';
import type { RitualSite } from '../../systems/puzzles/RitualNetwork';
import { LAKE_HEART } from '../../systems/SilverpondRituals';
import { drawHandoff, energyColumn, lightRim, passLight, rimEnd, ritualFloor } from './EnergyEffects';
import { Stage, W, H, atmosphere, star, halo, ripple, type XY, type Artwork } from './scenery';
import { Inlay } from './inlay';
import { RitualOrnament } from './RitualOrnament';
import { portraitPose, type PortraitSeat, type PortraitPose } from './RitualProgress';
import type { WorkshopVisit } from './WorkshopVisit';

const runes = [
  'M-7 0 L0 -13 7 0 0 13 Z M0 -17 V17',
  'M-6 5 L0 -5 6 5 M-4 -1 L0 -9 4 -1',
  'M-9 -6 L0 2 9 -6 M0 -12 V12',
  'M-6 7 V-7 L6 6 V-7',
].map(path => new Path2D(path));

export interface RitualLayout {
  lake?: LakeHabitatLayout;
  graph: { x: number; y: number; width: number; height: number };
  legend: XY;
  help: XY;
  back: XY;
  check: XY;
  active: PortraitSeat;
  first: PortraitSeat;
  second: PortraitSeat;
  title: XY;
  pad: XY;
}

export function playRitual(
  stage: HTMLElement,
  touch: HTMLElement,
  world: Stage,
  ctx: CanvasRenderingContext2D,
  sprites: Artwork,
  visit: WorkshopVisit,
  round: NumberWebRound,
  site: RitualSite,
  layout: RitualLayout,
  hideWords: boolean,
  leave: (toHeart?: boolean) => void,
  destination: 'map' | 'nest' = 'map',
) {
  const lifetime = new AbortController();
  const { signal } = lifetime;
  const enamel = new Inlay(ctx, sprites.atlas);
  const glow = (x: number, y: number, r: number, color: string, power = 1) =>
    halo(ctx, x, y, r, color, power);
  const denSite = () => ['runes', 'storm', 'thorns'].includes(site.biome);
  const lake = layout.lake ? lakeHabitat(ctx, sprites, site, layout.lake, world.backgroundWidth) : null;
  const atHeart = site.id === LAKE_HEART.id;
  const surface = ritualFloor(layout.graph, denSite());
  const ornament = destination === 'map' ? new RitualOrnament(layout.graph, denSite(), site.biome === 'runes') : null;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const touchScreen = matchMedia('(pointer: coarse)').matches;
  let lastPaint = -Infinity;
  const invalidate = () => { lastPaint = -Infinity; };
  for (const event of ['pointerdown', 'pointerup', 'pointercancel', 'pointerover', 'pointerout', 'focusin', 'focusout']) {
    stage.addEventListener(event, invalidate, { signal });
  }
  const participants = visit.readers.map((reader, i) => ({
    id: reader.id,
    identity: visit.identities[i],
    mark: i ? 'moon' : 'sun',
    home: i ? layout.second : layout.first,
    control: undefined as HTMLButtonElement | undefined,
    transform: '',
    portrait: visit.portrait(sprites, reader.player),
  }));
  type Reader = (typeof participants)[number];
  let turn = webTurn(round);
  let ownerId = turn.ownerId!;
  let pending: NumberWebRound | undefined;
  let changedAt = -100;
  let hurryAt: number | undefined;
  const handoffTime = () => (reduced.matches ? 0.65 : participants.length === 2 ? 1.8 : 1.3);
  const playerTurns = (id: string) => turn.number - 1 + Number(round.owners[id].completed);
  const actionLabel = () => {
    if (round.rewarded) return atHeart ? 'K srdci' : destination === 'map' ? 'Mapa' : 'Dál';
    return pending ? 'Dál' : turn.solved + 1 === turn.total ? 'Probudit' : 'Ověřit';
  };
  stage.setAttribute('role', 'group');
  let invalidUntil = 0,
    hover = '',
    pressed = '',
    badEdges: number[] = [],
    feedbackUntil = 0,
    awakenAt = -100,
    clock = performance.now() / 1000,
    demoAt: number | null = null;
  let transfer: { from: XY; to: XY; value: number; start: number } | null = null;
  let drag:
    | (XY & { value: number; from: XY; pointer: number; startX: number; startY: number; moved: boolean })
    | null = null;
  const entry = new NumberEntry();
  const save = () => visit.save();
  const mapView = () => {
    if (!signal.aborted) leave();
  };
  const view = () => round.owners[ownerId];
  const demoPuzzle: NumberWebPuzzle = {
    version: 1,
    id: 'visual-example',
    mode: 'nodes',
    template: WEB_TEMPLATES.find((t) => t.id === 'p3')!,
    givens: { 'n:a': 2, 'n:c': 4, 'r:red': 1, 'r:blue': 2 },
    unknowns: ['n:b'],
    solution: { 'n:a': 2, 'n:b': 3, 'n:c': 4, 'r:red': 1, 'r:blue': 2 },
    choices: [1, 2, 3, 4],
  };
  const maximum = () => view()?.profile.max ?? 10;
  const large = () => maximum() > 10;
  const biggerDemo: NumberWebPuzzle = {
    ...demoPuzzle,
    id: 'example-12',
    givens: { 'n:a': 11, 'n:c': 13, 'r:red': 1, 'r:blue': 2 },
    solution: { 'n:a': 11, 'n:b': 12, 'n:c': 13, 'r:red': 1, 'r:blue': 2 },
    choices: Array.from({ length: 21 }, (_, n) => n),
  };
  const puzzle = () => (demoAt === null ? view()?.puzzle : large() ? biggerDemo : demoPuzzle);
  const answers = (): Record<string, number> => {
    if (demoAt === null) return view()?.answers ?? {};
    const elapsed = clock - demoAt;
    return elapsed > 7.7 ? { 'n:b': large() ? 12 : 3 } : {};
  };
  const nodePos = (node: XY) => ({
    x: layout.graph.x + (node.x - 0.5) * layout.graph.width,
    y: layout.graph.y + (node.y - 0.5) * layout.graph.height,
  });
  function rulePos(i: number, count: number) {
    return { x: layout.legend.x + (i - (count - 1) / 2) * 174, y: layout.legend.y };
  }
  const offset = (k: PadKey): PadKey => ({ ...k, x: k.x + layout.pad.x - 297, y: k.y + layout.pad.y - 832 });
  let padKeys: PadKey[] = [];
  let checkDisabled = true;
  const previewStone = offset(basePreview);
  const keyFor = (n: number) => padKeys.find((k) => k.value === n) ?? previewStone;
  const displayedNumber = () => (entry.target ? (view()?.answers[entry.target] ?? null) : entry.loose);
  function slotPos(key: string) {
    const p = puzzle()!;
    return key.startsWith('n:')
      ? nodePos(p.template.nodes.find((n) => 'n:' + n.id === key)!)
      : rulePos(
          p.template.rules.findIndex((r) => 'r:' + r.id === key),
          p.template.rules.length,
        );
  }
  function button(
    id: string,
    label: string,
    x: number,
    y: number,
    w: number,
    h: number,
    fn: () => void,
    disabled = false,
    action = false,
  ) {
    const b = document.createElement('button');
    b.id = id;
    b.dataset.ritual = id;
    b.setAttribute('aria-label', label);
    b.style.cssText = `left:${x - w / 2}px;top:${y - h / 2}px;width:${w}px;height:${h}px`;
    b.disabled = disabled;
    if (action) b.className = 'action';
    b.addEventListener('pointerenter', () => {
      if (!disabled) hover = id;
    });
    b.addEventListener('pointerleave', () => {
      hover = '';
      pressed = '';
    });
    b.addEventListener('pointerdown', () => {
      if (!disabled) pressed = id;
    });
    b.addEventListener('pointerup', () => (pressed = ''));
    b.addEventListener('focus', () => (hover = id));
    b.addEventListener('blur', () => (hover = ''));
    b.addEventListener('click', () => {
      if (signal.aborted || b.disabled || !b.isConnected) return;
      fn();
    });
    if (id.startsWith('slot-'))
      b.setAttribute('aria-pressed', String(id === 'slot-' + entry.target?.replace(':', '-')));
    touch.append(b);
    return b;
  }
  function editable() {
    return !signal.aborted && !view().completed && demoAt === null;
  }
  function writeAnswer(key: string, value: number | null, from?: XY) {
    if (!editable()) return;
    const o = view()!;
    setNumberWebAnswer(round!, ownerId, o.instanceId, key, value);
    transfer =
      from && value !== null && !reduced.matches ? { from, to: slotPos(key), value, start: clock } : null;
    save();
  }
  function syncEntry() {
    invalidUntil = feedbackUntil = 0;
    badEdges = [];
    controls();
  }
  function place(key: string, value: number, from: XY) {
    writeAnswer(key, value, from);
    entry.reset();
    syncEntry();
  }
  function pickSlot(key: string) {
    if (!editable()) return;
    if (entry.loose !== null) {
      place(key, entry.loose, large() ? previewStone : keyFor(entry.loose));
      return;
    }
    // Tapping a filled socket arms replacement. The old value remains until
    // the first new digit so browsing or switching owners cannot erase work.
    entry.select(key);
    syncEntry();
  }
  function inputNumber(n: number, keyboard = false) {
    if (!editable()) return;
    if (!keyboard && !large() && entry.loose === n) {
      entry.reset();
      syncEntry();
      return;
    }
    const value = entry.input(n, maximum(), keyboard);
    if (value === null) {
      invalidUntil = clock + 0.52;
      return;
    }
    if (entry.target) {
      writeAnswer(entry.target, value, keyFor(n));
      if (!large() && !(keyboard && maximum() === 10 && n === 1)) entry.reset();
    }
    syncEntry();
  }
  function eraseNumber() {
    if (!editable()) return;
    const value = displayedNumber();
    if (value === null) return;
    const shorter = entry.erase(value, maximum());
    if (entry.target) writeAnswer(entry.target, shorter);
    syncEntry();
  }
  function startDemo(assisted = false) {
    if (!editable()) return;
    if (assisted) {
      const o = view()!;
      markNumberWebAssisted(round, ownerId, o.instanceId);
    }
    visit.hideWeb();
    demoAt = clock;

    entry.reset();
    invalidUntil = 0;
    badEdges = [];
    transfer = drag = null;
    save();
    controls();
  }
  function stopDemo() {
    demoAt = null;
    visit.showWeb(round, ownerId);
    entry.reset();
    invalidUntil = 0;
    controls();
  }
  // The domain has already checkpointed the next web. Keep showing the solved
  // one just long enough for the wave of light to reach the next player.
  function advance() {
    if (!pending || signal.aborted) return;
    round = pending;
    pending = undefined;
    turn = webTurn(round);
    ownerId = turn.ownerId!;
    changedAt = clock;
    visit.focus(round, ownerId);
    entry.reset();
    invalidUntil = feedbackUntil = 0;
    badEdges = [];
    transfer = drag = null;
    controls();
  }
  function submit() {
    if (signal.aborted || demoAt !== null) return;
    const o = view()!;
    if (round.rewarded) {
      leave(atHeart);
      return;
    }
    if (pending) {
      // A quick tap on Dál can shorten the pass, but the other child must
      // still see both portraits change seats before their web appears.
      if (ornament && participants.length === 2 && !reduced.matches) hurryAt ??= clock;
      else advance();
      return;
    }
    if (entry.loose !== null || !evaluateNumberWeb(o.puzzle, o.answers).complete) return;
    entry.reset();
    const result = visit.submit(round, ownerId);
    if (!result) {
      mapView();
      return;
    }
    if (!result.accepted) return;
    badEdges = result.badEdges;
    // The five-second mismatch hint only plays for a wrong answer.
    feedbackUntil = result.correct ? 0 : clock + 5;
    if (result.correct) {
      if (result.ritualCompletedNow && site.id === 'fox-den') {
        visit.speak('h04', 940, () => !stage.hidden && round.rewarded && demoAt === null);
      }
      turn = webTurn(round);
      if (lake && site.prop === 7) visit.heartPulse(turn.solved,turn.total);
      pending = result.nextRound;
      transfer = drag = null;
      awakenAt = clock;
      hurryAt = undefined;
    }
    controls();
  }
  function controls() {
    invalidate();
    padKeys = keys(maximum()).map(offset);
    touch.replaceChildren();
    hover = pressed = '';
    stage.dataset.round = String(turn.number);
    stage.dataset.solved = String(turn.solved);
    stage.dataset.total = String(turn.total);
    stage.dataset.turn = round.rewarded ? '' : participants.find((p) => p.id === ownerId)!.mark;
    stage.dataset.phase = round.rewarded
      ? 'complete'
      : pending
        ? 'handoff'
        : demoAt !== null
          ? 'demo'
          : 'play';
    stage.setAttribute('aria-label', site.name + ' ' + turn.solved + '/' + turn.total);
    button('back-map', destination === 'map' ? 'Mapa' : 'Zpět', layout.back.x, layout.back.y, 112, 112, mapView);
    const p = puzzle()!,
      o = view()!,
      demo = demoAt !== null;
    button(
      'help',
      demo ? 'Ukončit ukázku' : 'Předvést',
      layout.help.x,
      layout.help.y,
      112,
      112,
      () => {
        demo ? stopDemo() : startDemo(true);
      },
      o.completed,
    );
    if (participants.length === 2) {
      // The portraits identify the current child. They cannot skip or reorder a turn.
      for (const participant of participants) {
        const { id, identity, mark, home } = participant;
        const portrait = button(
          'owner-' + mark,
          'Hráč ' + identity.number + ' · ' + playerTurns(id) + '/' + RITUAL_ROUNDS,
          home.x,
          home.y,
          home.width,
          home.height,
          () => {},
          true,
        );
        participant.control = portrait;
        participant.transform = '';
        portrait.style.pointerEvents = 'none';
        portrait.style.zIndex = String(home.depth);
        portrait.setAttribute('aria-current', !round.rewarded && ownerId === id ? 'step' : 'false');
      }
    }
    if (demo) return;
    if (!o.completed) {
      for (const key of p.unknowns) {
        const pos = slotPos(key);
        button(
          'slot-' + key.replace(':', '-'),
          key.startsWith('n:') ? 'Kámen' : 'Hodnota barvy',
          pos.x,
          pos.y,
          key.startsWith('n:') ? 146 : 144,
          key.startsWith('n:') ? 146 : 144,
          () => pickSlot(key),
          o.completed,
        );
      }
      for (const k of padKeys) {
        if (k.id === 'erase') {
          button(k.id, 'Smazat', k.x, k.y, 92, 92, eraseNumber, displayedNumber() === null);
          continue;
        }
        const n = k.value ?? displayedNumber();
        if (n === null) continue;
        const b = button(k.id, k.value === undefined ? 'Číslo ' + n : String(n), k.x, k.y, 92, 92, () => {
          if (k.value !== undefined) inputNumber(n);
          else if (entry.target) {
            // A staged answer stays picked up until a socket receives it.
            // If already in a socket, the preview ends editing.
            entry.reset();
            syncEntry();
          }
        });
        b.onpointerdown = (e) => {
          b.setPointerCapture(e.pointerId);
          if (!e.isPrimary || e.button !== 0) return;
          pressed = b.id;
          const rect = stage.getBoundingClientRect();
          drag = {
            value: n,
            from: k,
            pointer: e.pointerId,
            x: ((e.clientX - rect.x) * W) / rect.width,
            y: ((e.clientY - rect.y) * H) / rect.height,
            startX: e.clientX,
            startY: e.clientY,
            moved: false,
          };
        };
      }
    }
    checkDisabled = !o.completed && (entry.loose !== null || !evaluateNumberWeb(p, o.answers).complete);
    button(
      'awaken',
      actionLabel(),
      layout.check.x,
      layout.check.y,
      339,
      104,
      submit,
      checkDisabled,
      true,
    );
  }
  window.addEventListener(
    'pointermove',
    (e) => {
      if (!drag || drag.pointer !== e.pointerId || !e.buttons) return;
      const box = stage.getBoundingClientRect();
      drag.x = ((e.clientX - box.x) * W) / box.width;
      drag.y = ((e.clientY - box.y) * H) / box.height;
      if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 8) drag.moved = true;
    },
    { signal },
  );
  window.addEventListener(
    'pointerup',
    (e) => {
      if (!drag || drag.pointer !== e.pointerId) return;
      const rect = stage.getBoundingClientRect();
      drag.x = ((e.clientX - rect.x) * W) / rect.width;
      drag.y = ((e.clientY - rect.y) * H) / rect.height;
      drag.moved ||= Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 8;
      const d = drag;
      if (d.moved && puzzle()) {
        const target =
          editable() &&
          puzzle()!.unknowns.find((k) => {
            const p = slotPos(k);
            return Math.hypot(d.x - p.x, d.y - p.y) < 82;
          });
        if (target) place(target, d.value, d.from);
        else controls();
      }
      drag = null;
      pressed = '';
    },
    { signal },
  );
  window.addEventListener(
    'pointercancel',
    () => {
      drag = null;
      pressed = '';
    },
    { signal },
  );
  function circle(x: number, y: number, r: number, fill: string) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  function text(value: string, x: number, y: number, size: number, color = '#4d371e', weight = 'bold') {
    ctx.save();
    ctx.font = `${weight} ${size}px Georgia`;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#fff3c399';
    ctx.shadowOffsetY = 1.5;
    ctx.fillText(value, x, y);
    ctx.restore();
  }
  function ring(x: number, y: number, r: number, color = '#fff0a0', dash = false) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    if (dash) ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  function pips(value: number, x: number, y: number, color = '#80622e', size = 4.5) {
    if (value < 0 || value > 10) return;
    const rows = value > 5 ? [5, value - 5] : [value];
    rows.forEach((count, row) => {
      for (let i = 0; i < count; i++)
        circle(x + (i - (count - 1) / 2) * 14, y + (rows.length > 1 ? row * 13 - 6 : 0), size, color);
    });
  }
  const hand = (x: number, y: number) => teachingHand(ctx, x, y);
  function drawMapGlyph(x: number, y: number, size: number, ink = '#4e371d') {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-size, -size * 0.7);
    ctx.lineTo(-size * 0.3, -size * 0.95);
    ctx.lineTo(size * 0.3, -size * 0.65);
    ctx.lineTo(size, -size * 0.9);
    ctx.lineTo(size, size * 0.7);
    ctx.lineTo(size * 0.3, size * 0.95);
    ctx.lineTo(-size * 0.3, size * 0.65);
    ctx.lineTo(-size, size * 0.9);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-size * 0.3, -size * 0.95);
    ctx.lineTo(-size * 0.3, size * 0.65);
    ctx.moveTo(size * 0.3, -size * 0.65);
    ctx.lineTo(size * 0.3, size * 0.95);
    ctx.stroke();
    circle(0, 0, 4, ink);
    ctx.restore();
  }
  function elevation(id: string) {
    return id && id === pressed ? 3 : id && id === hover ? -3 : 0;
  }
  function stone(x: number, y: number, size: number, pebble = false, id = '') {
    const dy = elevation(id);
    enamel.stone(x, y + dy, size * (pebble ? 0.3 : 0.368), denSite(), false, !!dy, pebble, clock);
    return dy;
  }
  function lettering(value: string, x: number, y: number, size: number, color = '#fff4c9', ink = '#291b0f') {
    ctx.save();
    ctx.translate(x, y);
    ctx.font = 'bold ' + size + 'px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.lineWidth = Math.max(2.4, size * 0.115);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = ink;
    ctx.shadowColor = '#080c11';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;
    ctx.strokeText(value, 0, 0);
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillText(value, 0, 0);
    ctx.restore();
  }
  function title(value: string, y: number, size: number) {
    const x = layout.title.x;
    ctx.save();
    ctx.font = 'bold ' + size + 'px Georgia, serif';
    const edge = hideWords ? 14 : ctx.measureText(value).width / 2 + 17;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.24);
    if (!hideWords) glow(0, 0, edge + 159, '#14231c', 0.66);
    ctx.restore();
    for (const sign of [-1, 1]) {
      ctx.save();
      ctx.translate(x + edge * sign, y);
      ctx.scale(sign, 1);
      ctx.strokeStyle = '#ffdf86';
      ctx.fillStyle = '#ffdf86';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#392210';
      ctx.shadowBlur = 3;
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.bezierCurveTo(35, 0, 41, 3, 85, -2);
      ctx.stroke();
      // Illuminate the existing three leaves on the title scroll. In co-op
      // the left spray belongs to the first portrait and the right to the second.
      const id = participants[sign > 0 && participants.length > 1 ? 1 : 0].id;
      for (let i = 0; i < RITUAL_ROUNDS; i++) {
        const lit = i < playerTurns(id);
        const x = 18 + i * 23;
        if (lit) glow(x, -8, 28, '#ffce45', 0.97);
        ctx.beginPath();
        ctx.ellipse(x, -8, 13, 6, 0.62, 0, 2 * Math.PI);
        ctx.fillStyle = lit ? '#fff7b2' : '#35252c';
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = lit ? '#ffc847' : '#e5c181';
        ctx.stroke();
        if (lit) star(ctx, x - 1, -8, 7, '#ffffff');
      }
      star(ctx, 4, 0, 8, '#fff0ad');
      ctx.restore();
    }
    ctx.restore();
    if (!hideWords) lettering(value, x, y, size);
  }
  function node(node: WebNode, p: NumberWebPuzzle, a: Record<string, number>, time: number, active: boolean) {
    const { x, y } = nodePos(node),
      key = 'n:' + node.id,
      value = p.givens[key] ?? a[key],
      empty = value === undefined;
    const dy = p.unknowns.includes(key) ? elevation('slot-n-' + node.id) : 0;
    const fresh = transfer?.to.x === x && transfer?.to.y === y;
    const lit = active || entry.target === key || !!dy || fresh || (empty && entry.loose !== null);
    if (!denSite()) {
      ctx.save();
      ctx.translate(x, y + 72);
      ctx.scale(1, 0.28);
      glow(0, 0, 105, '#103b36', 0.88);
      ctx.globalCompositeOperation = 'screen';
      glow(0, 0, 83, empty ? '#4ed2cc' : '#ffe07d', lit ? 0.41 : 0.19);
      ctx.restore();
      ripple(ctx, x, y + 43, 95, (time * 0.28 + x * 0.2) % 1, '#b7fff8');
    }
    enamel.stone(x, y + dy, 69, denSite(), empty, lit, false, time);
    if (!active && entry.target === key) ring(x, y + dy, 77, '#ffec92');
    if (!empty) {
      const count = value > 0 && value <= 10;
      text(String(value), x, y + dy + (count ? -5 : 3), value > 99 ? 47 : 56, '#4e2a0e');
      if (count) pips(value, x, y + dy + 31, '#95662d', 4);
    }
  }
  function rule(
    id: string,
    i: number,
    count: number,
    p: NumberWebPuzzle,
    a: Record<string, number>,
    time: number,
    active: boolean,
  ) {
    const pos = rulePos(i, count),
      key = 'r:' + id,
      value = p.givens[key] ?? a[key],
      empty = value === undefined;
    const x = pos.x,
      y = pos.y + (p.unknowns.includes(key) ? elevation('slot-r-' + id) : 0);
    const selectedHere = !active && entry.target === key;
    enamel.stone(
      x,
      y,
      67,
      denSite(),
      empty,
      active || selectedHere || y !== pos.y || (empty && entry.loose !== null),
      false,
      time,
      true,
    );
    if (selectedHere) ring(x, y, 74);
    enamel.arrow({ x: x - 36, y: y - 21 }, { x: x + 36, y: y - 21 }, id, time, false, true);
    if (empty) {
      ctx.save();
      ctx.strokeStyle = '#ffe397';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.roundRect(x - 25, y + 7, 50, 33, 8);
      ctx.stroke();
      ctx.restore();
    } else text((value >= 0 ? '+' : '−') + Math.abs(value), x, y + 25, 36);
  }
  // Projected inlays sit below the puzzle. The stone floor carries stencilled
  // runes while the pond catches curved reflections from the light above.
  function sanctuary(t: number, k: number, den: boolean, filled: number, lit: number) {
    const strength = 0.12 + 0.21 * filled + 0.57 * k;
    ctx.save();
    const { x, y, floor, hue } = surface;
    ctx.translate(x, y);
    ctx.scale(1, floor);
    const r = 481;
    ctx.lineCap = 'round';
    ctx.lineWidth = 2;
    if (den) {
      const engraved = ctx.createLinearGradient(0, -503, 0, -200);
      engraved.addColorStop(0, '#1b132100');
      engraved.addColorStop(1, '#1b13218c');
      ctx.strokeStyle = engraved;
      for (const size of [448, 490, 504]) {
        ctx.beginPath();
        ctx.arc(0, 0, size, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 48; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 24);
        ctx.translate(0, -469);
        const v = (Math.sin(t * 1.45 + i * 0.393) + 1) * 0.5;
        ctx.globalAlpha = Math.min(1, strength * 0.76 + 0.08 + v * v * v * 0.19);
        ctx.strokeStyle = hue;
        ctx.lineWidth = i % 3 === 0 ? 2.65 : 2.1;
        ctx.stroke(runes[i % runes.length]);
        ctx.restore();
      }
    } else ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < (den ? 2 : 4); i++) {
      const a = t * (0.064 + i * 0.028) + i * 2.35;
      ctx.strokeStyle = hue;
      ctx.lineWidth = i === 0 ? 2.9 : 1.55;
      ctx.globalAlpha = strength * (i === 0 ? 0.89 : 0.58);
      ctx.beginPath();
      ctx.arc(0, 0, r + (den ? i * 48 - 32 : 15 * i - 12 + 9 * Math.sin(a * 4)), a, a + 3.09);
      ctx.stroke();
    }
    for (let i = 0; i < 29; i++) {
      const a = t * 0.083 + i * 2.39996;
      const size = den ? 505 : r + Math.sin(i * 12.23 + t * 0.7) * 18;
      const x = size * Math.cos(a),
        y = size * Math.sin(a);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, 1 / floor);
      ctx.globalAlpha = (0.28 + 0.7 * Math.sin(a * 5) ** 2) * (0.37 + k * 0.54 + filled * 0.08);
      glow(0, 0, 13 + k * 14, hue, 0.95);
      star(ctx, 0, 0, 4 + 4 * k, '#fff4ac');
      ctx.restore();
    }
    // Each solved web sends one wave through the engraving. Its light stays
    // on the floor when the next child takes over, including after a reload.
    if (!ornament) lightRim(ctx, surface, t, turn.total, lit);
    ctx.restore();
  }
  function pillar(t: number, k: number, warm: boolean) {
    const c = ctx,
      x = W / 2,
      y = 497;
    if (k <= 0) return;
    const color = warm ? '#ffb041' : site.color;
    c.save();
    c.globalAlpha = k;
    c.globalCompositeOperation = 'screen';
    const height = 532 * k;
    const g = c.createLinearGradient(x - 105, 0, x + 105, 0);
    for (const [a, hex] of [
      [0, '00'],
      [0.17, '45'],
      [0.33, 'a1'],
      [0.47, 'ee'],
      [0.58, 'ce'],
      [0.8, '73'],
      [1, '00'],
    ] as const)
      g.addColorStop(a, color + hex);
    c.fillStyle = g;
    c.fillRect(x - 105, y - height, 210, height);
    for (let i = 0; i < 13; i++) {
      const xx = x + Math.sin(1.7 * i + t * 0.8) * 83;
      c.fillStyle = '#fffdcd44';
      c.fillRect(xx, y - height, 1.6 + (i % 3), height);
    }
    glow(x, y, 181, '#fff088', 0.78 * k);
    c.lineWidth = 2.7;
    for (let j = 0; j < 3; j++) {
      c.strokeStyle = j ? '#fff5b0' : '#fffad9';
      c.shadowColor = color;
      c.shadowBlur = 15;
      c.beginPath();
      c.ellipse(x, y, 494 - j * 7, 264 - j * 4, 0, t * 0.4 + j * 2.094, t * 0.4 + j * 2.094 + 1.93);
      c.stroke();
    }
    c.restore();
    energyColumn(c, x, y, height, 234, t, color, k, reduced.matches);
    c.save();
    c.globalAlpha = k;
    for (let j = 0; j < 2; j++) {
      c.beginPath();
      for (let i = 0; i <= 100; i++) {
        const f = i * 0.01;
        const xx = x + Math.sin(Math.PI * (j + f * 3.65) + t * 1.29) * 103;
        if (i === 0) c.moveTo(xx, y);
        else c.lineTo(xx, y - f * height);
      }
      c.strokeStyle = warm ? '#ffcb5390' : '#6bffe395';
      c.shadowColor = color;
      c.shadowBlur = 17;
      c.lineWidth = 6;
      c.stroke();
      c.strokeStyle = '#fffee6';
      c.lineWidth = 1.5;
      c.stroke();
    }
    c.restore();
    c.save();
    c.globalCompositeOperation = 'screen';
    for (let i = 0; i < 68; i++) {
      const f = (t * (0.13 + 0.05 * (i % 3)) + i * 0.613) % 1;
      const xx = x + Math.sin(i * 31.71 + f * 3.1) * (70 + 135 * Math.pow(1 - f, 4)),
        yy = y - f * height;
      c.globalAlpha = k * Math.sin(f * Math.PI);
      star(c, xx, yy, i % 3 === 0 ? 8 : 4, '#fffce2');
      glow(xx, yy, 13, color, 0.9);
    }
    c.restore();
  }
  // Put the count on an open side of the failed edge. Avoid obscuring another
  // relationship, even when ten counters have to fit in the same example.
  function mismatch(p: NumberWebPuzzle, values: Record<string, number>, index: number) {
    const e = p.template.edges[index];
    const a = slotPos('n:' + e.from),
      b = slotPos('n:' + e.to);
    const expected = values['n:' + e.from] + values['r:' + e.rule],
      actual = values['n:' + e.to],
      count = Math.max(actual, expected);
    if (!Number.isFinite(count) || count <= 0 || count > 20 || expected < 0 || actual < 0) return;
    const points = p.template.nodes.map(nodePos);
    const lines = p.template.edges.map((edge) => [slotPos('n:' + edge.from), slotPos('n:' + edge.to)]);
    const rows = Math.ceil(count / 10);
    const w = Math.min(10, count) * 17 + 10;
    const halfHeight = rows === 1 ? 16 : 26;
    const side = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
    for (const d of [52, -52, 85, -85, 111, -111, 143, -143, 173, -173]) {
      const x = (a.x + b.x) / 2 + d * Math.cos(side),
        y = (a.y + b.y) / 2 + d * Math.sin(side);
      if (x - w / 2 < 347 || x + w / 2 > 1325 || y < 141 || y > 697) continue;
      const near = (p: XY, r: number) =>
        Math.hypot(Math.max(0, Math.abs(p.x - x) - w / 2), p.y - y) < r + (halfHeight - 16);
      if (points.some((q) => near(q, 90))) continue;
      if (participants.length === 2 && destination === 'map' && near(layout.active, layout.active.width * 0.6))
        continue;
      if (
        lines.some(([u, v]) => {
          for (let step = 0; step <= 40; step++) {
            const f = step / 40;
            if (near({ x: u.x + (v.x - u.x) * f, y: u.y + (v.y - u.y) * f }, 35)) return true;
          }
          return false;
        })
      )
        continue;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x - w / 2 - 5, y - halfHeight, w + 10, 2 * halfHeight, 14);
      ctx.fillStyle = '#192e29ea';
      ctx.fill();
      ctx.strokeStyle = '#e3b067';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      for (let i = 0; i < count; i++) {
        const xx = x + ((i % 10) - (Math.min(count, 10) - 1) / 2) * 17;
        const yy = y + (rows === 1 ? 0 : i < 10 ? -9 : 9);
        circle(xx, yy, 6, i < expected ? (i < values['n:' + e.from] ? '#e7f2ce' : '#efc751') : '#8d7057');
        if (i >= actual) ring(xx, yy, 6, '#f6dfb4', true);
      }
      ctx.restore();
      break;
    }
  }
  function drawPad(time: number) {
    const elapsed = demoAt === null ? null : clock - demoAt;
    const staged =
      elapsed === null
        ? displayedNumber()
        : !large() || elapsed < 3.2 || elapsed > 6.2
          ? null
          : elapsed < 4.8
            ? 1
            : 12;
    const empty = staged === null;
    const drawKey = (k: PadKey) => {
      const erase = k.id === 'erase',
        readout = k.id === 'number-preview';
      const demoPress =
        elapsed !== null &&
        large() &&
        ((k.value === 1 && Math.abs(elapsed - 3.2) < 0.18) ||
          (k.value === 2 && Math.abs(elapsed - 4.8) < 0.18));
      const active = readout ? !empty : !erase && !large() && staged === k.value;
      const invalid = readout && clock < invalidUntil;
      const disabled = erase && empty;
      const dy = demoPress ? 3 : disabled || elapsed !== null ? 0 : elevation(k.id);
      const x = k.x,
        y = k.y + dy;
      ctx.save();
      if (disabled) ctx.globalAlpha = 0.54;
      if (active || dy || invalid) halo(ctx, x, y, 73, invalid ? '#ff8b38' : '#fff098', 0.93);
      ctx.shadowColor = '#122217b8';
      ctx.shadowOffsetY = dy > 0 ? 1 : 5;
      ctx.shadowBlur = dy > 0 ? 3 : 7;
      const face = sprites[readout ? 'pad-readout' : erase ? 'pad-erase' : 'pad-stone'];
      ctx.drawImage(face, x - 45, y - 45, 90, 90);
      ctx.restore();
      if (k.value !== undefined) text(String(k.value), x, y + 1, k.value === 10 ? 38 : 44);
      else if (readout && staged !== null) {
        text(String(staged), x, y + 1, staged >= 10 ? 37 : 42, '#fff5ba');
        if (staged > 0 && staged * 10 <= maximum() && (reduced.matches || Math.sin(time * 5) > -0.3)) {
          ctx.fillStyle = '#ffeca8';
          ctx.fillRect(x + 12, y + 11, 8, 2.6);
        }
      }
      if (active || dy || invalid) ring(x, y, 42, invalid ? '#ff7b51' : dy ? '#ffffdd' : '#ffe475');
    };
    padKeys.forEach(drawKey);
  }
  function numberDemo(elapsed: number, from: XY, to: XY, rule: XY) {
    const { x: ox, y: oy } = previewStone;
    if (elapsed < 2.7) {
      if (elapsed < 1.6) ring(from.x, from.y, 78);
      if (elapsed > 0.8) ring(rule.x, rule.y, 72);
      if (elapsed > 1.5) ring(to.x, to.y, 78);
      return;
    }
    if (elapsed < 6.2) {
      const source = elapsed < 4 ? keyFor(1) : elapsed < 5.4 ? keyFor(2) : previewStone;
      const t = elapsed < 4 ? 3.2 : elapsed < 5.4 ? 4.8 : 5.95;
      const press = Math.max(0, 1 - Math.abs(elapsed - t) * 3);
      ring(source.x, source.y, 43);
      hand(source.x + 12, source.y + 18 + press * 14);
    } else if (elapsed < 7.7) {
      const f = (elapsed - 6.2) / 1.5;
      // Clear the given stone before rising through the middle of the triangle.
      const x = ox + (to.x - ox) * (1 - (1 - f) ** 2.1),
        y = oy + (to.y - oy) * f ** 1.5;
      stone(x, y, 125, true);
      text('12', x, y, 37);
      hand(x + 24, y + 39);
    }
  }
  function pose(reader: Reader, flight: number): PortraitPose {
    if (destination === 'nest') {
      return { x: reader.home.x, y: reader.home.y, size: reader.home.width, emphasis: Number(!round.rewarded && ownerId === reader.id) };
    }
    return portraitPose(layout, reader.home, ownerId === reader.id, round.rewarded, flight);
  }

  function drawPortrait(reader: Reader, moving: PortraitPose, t: number) {
    const { id, identity, portrait, home, control } = reader;
    const { x, y, size, emphasis } = moving;
    const scale = size / 112;
    // Keep the accessible portrait in the same place as its artwork, including
    // when the page is opened straight into the second child's saved turn.
    if (control) {
      const transform = `translate(${x - home.x}px,${y - home.y}px) scale(${size / home.width})`;
      if (reader.transform !== transform) {
        reader.transform = transform;
        control.style.transform = transform;
      }
    }
    const pulse = reduced.matches ? 0 : Math.max(0, 1 - (t - changedAt) / 1.2);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    if (emphasis > 0) {
      glow(0, 0, 87 + pulse * 18, '#ffb326', emphasis * (0.85 + pulse * 0.15));
      ctx.save();
      for (let i = 0; i < 7; i++) {
        const a = i * Math.PI * 2 / 7 - t * 0.27;
        const radius = 58 + 3 * Math.cos(i * 5 + t * 1.5);
        ctx.globalAlpha = emphasis * (0.72 + 0.28 * Math.sin(i + t * 3));
        star(ctx, Math.cos(a) * radius, Math.sin(a) * radius, 4 + (i % 3) * 2, '#fff4af');
      }
      ctx.restore();
    }
    if (!round.rewarded) ctx.globalAlpha = 0.7 + 0.3 * emphasis;
    enamel.stone(0, 0, 49, denSite(), false, false, false, t);
    const fit = Math.min(87 / portrait.width, 90 / portrait.height);
    const w = portrait.width * fit, h = portrait.height * fit;
    ctx.drawImage(portrait, -w / 2, -h / 2, w, h);
    ctx.globalAlpha = 1;
    if (emphasis > 0) {
      ctx.globalAlpha = emphasis;
      ring(0, 0, 52, '#fff0ad');
      ctx.globalAlpha = 1;
    }
    const finished = playerTurns(id) === RITUAL_ROUNDS;
    circle(39, 35, 22, '#47321c');
    circle(39, 35, 20, finished ? '#285740' : '#' + identity.color.toString(16).padStart(6, '0'));
    lettering(finished ? '✓' : String(identity.number), 39, 36, 27, '#fff9e0', '#37200f88');
    ctx.restore();
  }

  function draw(t: number) {
    const elapsed = t - awakenAt + (hurryAt === undefined ? 0 : (t - hurryAt) * 3);
    if (pending && elapsed >= handoffTime()) advance();
    ctx.clearRect(0, 0, W, H);
    const time = reduced.matches ? 1 : t,
      den = denSite(),
      p = puzzle(),
      demo = demoAt !== null;
    const complete = !demo && round.rewarded;
    const since = reduced.matches ? 10 : Math.max(0, elapsed);
    const wave = Math.min(1, since / 0.96);
    const lit = Math.max(0, turn.solved - 1 + wave * wave * (3 - 2 * wave));
    const k = complete ? Math.max(0, Math.min(1, (since - 0.44) / 1.27)) : 0;
    const pulse = wave < 1 ? Math.sin(wave * Math.PI) : 0;
    const charge = Math.min(1, (lit / turn.total) * 0.72 + pulse * 0.29 + k * 0.28);
    const passing = !!pending || complete;
    const flight = passing ? Math.min(1, Math.max(0, (since - 0.86) / 0.94)) : 0;
    const next = pending && !reduced.matches && flight > 0 && participants.length === 2
      ? participants.find((reader) => reader.id !== ownerId)
      : undefined;
    const handoff = next && pose(next, flight);
    const source = handoff && (ornament?.handoffOrigin(turn.solved) ?? rimEnd(surface, turn.solved, turn.total));
    let light: XY | undefined;
    if (handoff && source) light = passLight(source, handoff, flight);
    else if (complete) light = { x: 836 + Math.cos(time * 2) * 65, y: 489 - 200 * k + 80 * Math.sin(time) };
    else if (transfer) light = transfer.to;
    else if (entry.target) light = slotPos(entry.target);
    else if (p) {
      const f = (time * 0.46) % p.template.edges.length;
      const e = p.template.edges[Math.floor(f)];
      const a = slotPos('n:' + e.from),
        b = slotPos('n:' + e.to),
        u = f % 1;
      if (!hover && !drag && !world.followPointer())
        light = { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
    }

    if (lake) lake(time, lit / turn.total, k, since, 'back', participants.length === 2);
    else world.draw(site.petId, den, time, charge, site.color, reduced.matches, site.biome === 'runes', light);
    if (p) sanctuary(time, ornament ? charge * 0.18 : charge, den, Object.keys(answers()).length / Math.max(1, p.unknowns.length), lit);
    ornament?.draw(ctx, time, lit, turn.total, world.view);
    if (lake) lake(time, lit / turn.total, k, since, 'front', participants.length === 2);
    else drawHabitat(
      ctx,
      sprites,
      site.petId,
      site.color,
      time,
      charge,
      world.view,
      reduced.matches,
      since < 0.96,
    );
    atmosphere(ctx, time, den, site.color, charge);
    if (handoff && source) drawHandoff(ctx, source, ornament ? '#7affda' : surface.hue, handoff, flight);
    pillar(time, k, den);

    title(demo ? 'Zkus to' : site.name, layout.title.y, 43);
    if (!p) {
      ring(836, 485, 41, '#ffe48a', true);
      return;
    }
    const a = answers();
    const owner = view()!;
    const done = !!complete || (!demo && owner.completed);
    p.template.edges.forEach((e, i) => {
      const from = slotPos('n:' + e.from),
        to = slotPos('n:' + e.to);
      enamel.arrow(
        from,
        to,
        e.rule,
        time + i * 0.8,
        !done && !demo && badEdges.includes(i) && t < feedbackUntil,
        false,
        done,
      );
    });
    for (const n of p.template.nodes) node(n, p, a, time, done);
    p.template.rules.forEach((r, i) => rule(r.id, i, p.template.rules.length, p, a, time, done));
    if (!done) {
      drawPad(time);
    }
    if (!demo) {
      const disabled = checkDisabled;
      const dy = disabled ? 0 : elevation('awaken'),
        y = layout.check.y + dy;
      enamel.action(layout.check.x, y, !disabled, !!dy, den);
      const x = layout.check.x + (hideWords ? 0 : 101);
      if (!hideWords)
        lettering(actionLabel(), layout.check.x - 38, y + 2, 36, disabled ? '#cdc19c' : '#fff1c1');
      if (round.rewarded && atHeart) {
        const pearl = sprites['lake-pearl'];
        const scale = 66 / Math.max(pearl.width, pearl.height);
        const w = pearl.width * scale, h = pearl.height * scale;
        ctx.drawImage(pearl, x - w / 2, y - h / 2, w, h);
      } else if (round.rewarded && destination === 'map') drawMapGlyph(x, y, 25, '#fff4b1');
      else lettering(owner.completed ? '➜' : '✓', x, y + 3, 49, disabled ? '#bfb48e' : '#ffefa9');
    }
    const back = stone(layout.back.x, layout.back.y, 133, false, 'back-map');
    if (destination === 'map') drawMapGlyph(layout.back.x, layout.back.y + back, 26);
    else lettering('↶', layout.back.x, layout.back.y + back, 49, '#fff4b1');
    const help = stone(layout.help.x, layout.help.y, 133, false, 'help');
    text(demo ? '»' : '▶', layout.help.x + 2, layout.help.y + help, 37);
    if (participants.length === 2) {
      for (const reader of participants) drawPortrait(reader, pose(reader, flight), time);
    }
    if (demoAt !== null && p) {
      const d = t - demoAt,
        from = nodePos(p.template.nodes[0]),
        to = nodePos(p.template.nodes[1]),
        legend = rulePos(0, p.template.rules.length);
      if (large()) {
        numberDemo(d, from, to, legend);
      } else {
        if (d > 1 && d < 6.2) {
          const f = Math.max(0, Math.min(1, (d - 2) / 2.5));
          for (let i = 0; i < 2; i++)
            circle(
              from.x + (to.x - from.x) * f + (i - 0.5) * 18,
              from.y + (to.y - from.y) * f - 111,
              7,
              '#f8e49b',
            );
          if (d > 2.8) {
            const q = Math.min(1, (d - 2.8) / 1.2);
            circle(
              legend.x + (from.x + (to.x - from.x) * f - legend.x) * q + 28,
              legend.y + (from.y + (to.y - from.y) * f - 111 - legend.y) * q,
              7,
              '#d2a23b',
            );
          }
          if (d > 4.5) pips(3, to.x, to.y - 111, '#f8e49b', 7);
        }
        if (d > 6.2 && d < 8.2) {
          const f = Math.min(1, (d - 6.2) / 1.5),
            start = keyFor(3),
            x = start.x + (to.x - start.x) * f,
            y = start.y + (to.y - start.y) * f;
          stone(x, y, 120, true);
          text('3', x, y, 40);
          hand(x + 22, y + 35);
        }
      }
      if (d > 8.3 && d < 10) ring(to.x, to.y, 78, '#f5ed9e');
      if (d > 10.2) stopDemo();
    }
    if (transfer) {
      const f = (t - transfer.start) / 0.28;
      if (f >= 1) transfer = null;
      else {
        const s = 1 - (1 - f) ** 3,
          x = transfer.from.x + (transfer.to.x - transfer.from.x) * s,
          y = transfer.from.y + (transfer.to.y - transfer.from.y) * s - 35 * Math.sin(f * Math.PI);
        stone(x, y, 120, true);
        text(String(transfer.value), x, y, 40);
      }
    }
    if (
      !done &&
      entry.loose !== null &&
      p &&
      demoAt === null &&
      p.unknowns.filter((k) => answers()[k] === undefined).length === 1 &&
      !drag?.moved
    ) {
      const dest = slotPos(p.unknowns.find((k) => answers()[k] === undefined)!),
        f = (time * 0.65) % 1;
      if (f < 0.75) hand(dest.x + 35, dest.y + 25 + 8 * Math.sin(f * Math.PI));
    }
    if (drag?.moved) {
      stone(drag.x, drag.y, 126, true);
      text(String(drag.value), drag.x, drag.y, 43);
    }
    if (!done && !demo && badEdges.length && t < feedbackUntil)
      mismatch(p, { ...p.givens, ...a }, badEdges[0]);
    if (k > 0 && k < 1) {
      ctx.save();
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = '#ffefb7';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(836, 493, 67 + k * 520, 35 + k * 307, 0, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.restore();
    }
  }

  window.addEventListener(
    'keydown',
    (event) => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.isComposing || stage.hidden)
        return;
      const key = event.key;
      if (key === 'Escape') {
        if (demoAt !== null) stopDemo();
        else if (entry.target || entry.loose !== null) {
          entry.reset();
          syncEntry();
        } else mapView();
      } else if (demoAt !== null) return;
      else if (/^[0-9]$/.test(key)) inputNumber(Number(key), true);
      else if (key === 'Backspace' || key === 'Delete') eraseNumber();
      else if (key === 'Enter' && !(event.target instanceof HTMLButtonElement)) {
        const next = view().puzzle.unknowns.find((k) => !Object.hasOwn(view().answers, k));
        if (next) pickSlot(next);
        else submit();
      } else return;
      event.preventDefault();
    },
    { signal },
  );
  visit.focus(round, ownerId);
  controls();
  return {
    render(t: number) {
      const interval = t - clock;
      clock = t;
      // Limit ambient motion to 15 fps on touch screens. After a slow frame,
      // leave one tick free for input. Feedback and gestures bypass the limit.
      const ambientDelay = Math.max(1 / 15 - 0.002, Math.min(1 / 6, interval * 1.5));
      if (touchScreen && t >= lastPaint && t - lastPaint < ambientDelay &&
          !drag && !transfer && !pending && demoAt === null && t >= feedbackUntil && t >= invalidUntil &&
          t - awakenAt > 1.8 && t - changedAt > 1.2) return;
      lastPaint = t;
      draw(t);
    },
    destroy() {
      visit.hideWeb();
      lifetime.abort();
      world.hide();
      touch.replaceChildren();
    },
  };
}
