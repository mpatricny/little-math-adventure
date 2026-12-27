import { evaluate } from '../../systems/forge/geodes.js';
import { paint } from './paint.js';
const bagOf = (s) => s.book.bag;
const available = (s) => bagOf(s).flatMap((value, id) => (s.work.ids.includes(id) ? [] : [{ value, id }]));
function stacks(s) {
  const values = new Map();
  for (const { value, id } of available(s)) {
    if (!values.has(value)) values.set(value, []);
    values.get(value).push(id);
  }
  return [...values].sort(([a], [b]) => a - b).map(([value, ids]) => ({ value, ids }));
}
export function attachBench({ root, art, controls, pictures, scene, model, actions, signal, blind, speak, observe, submitted }) {
  const s = model.state;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const v = {
    t: 0,
    stamp: 0,
    screen: 'shelf',
    held: null,
    target: null,
    drag: null,
    bad: null,
    press: '',
    over: '',
    blind,
    demo: false,
    finish: null,
    still: reduced.matches,
    scene,
  };
  const picking = () => model.animals.find((p) => p.id === s.picked);
  const point = (e) => {
    let r = art.getBoundingClientRect();
    return { x: (960 * (e.clientX - r.left)) / r.width, y: (540 * (e.clientY - r.top)) / r.height };
  };
  let buttons = [],
    focusAfter;
  function change(name) {
    Object.assign(v, {
      op: null,
      flash: null,
      screen: name,
      stamp: performance.now() / 1000,
      held: null,
      target: null,
      drag: null,
      bad: null,
      press: '',
      over: '',
      demo: false,
      finish: null,
    });
    root.dataset.page = name;
    refresh();
  }
  function shelf(page = 0) {
    v.page = page;
    change('shelf');
  }
  function toForge(p = picking(), more = false) {
    if (!model.start(p, more)) return;
    s.picked = p.id;
    v.entered = performance.now() / 1000;
    v.bagOpen = true;
    change('forge');
  }
  function again() {
    toForge(picking(), true);
  }
  const makeChoices = (value, max) => {
    const values = [value];
    for (let i = 1; values.length < 3; i++) {
      for (const t of [value - i, value + i]) if (t >= 1 && t <= max && values.length < 3) values.push(t);
    }
    for (let i = 2; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [values[i], values[j]] = [values[j], values[i]];
    }
    return values;
  };
  function canSplit(n) {
    return !!model.course.combos.get(n)?.length;
  }
  function canMerge(i, j) {
    const arr = bagOf(s);
    return i != null && j != null && i !== j && model.course.joins(arr[i], arr[j]);
  }
  function operation(kind, inputs = v.held == null ? [] : [v.held]) {
    v.held = v.bad = v.drag = v.flash = null;
    v.bagOpen = true;
    const bag = bagOf(s),
      free = available(s);
    if (
      inputs.length === 1 &&
      !(kind === 'split' ? canSplit(bag[inputs[0]]) : free.some((t) => canMerge(t.id, inputs[0])))
    )
      inputs = [];
    v.op = { kind, inputs, wrong: null };
    configure();
  }
  function configure() {
    const o = v.op;
    const bag = bagOf(s);
    if (o.kind === 'split' && o.inputs.length) {
      const value = bag[o.inputs[0]];
      o.pairs = model.course.combos.get(value);
      o.source = value;
    }
    if (o.kind === 'merge' && o.inputs.length === 2) {
      // D accepts 10 + 3 even when 3 + 10 is outside the trained direction.
      if (!model.course.known(bag[o.inputs[0]], bag[o.inputs[1]])) o.inputs.reverse();
      o.sum = bag[o.inputs[0]] + bag[o.inputs[1]];
      o.answers = makeChoices(o.sum, Math.min(model.course.profile.max, 20));
    }
    refresh();
  }
  function pair(a, b) {
    const o = v.op;
    if (model.course.profile.subtraction && model.course.known(o.source, -b)) {
      o.part = b;
      o.sum = a;
      o.answers = makeChoices(a, Math.max(3, o.source - 1));
      refresh();
    } else finishOp([a, b]);
  }
  function answerOp(n) {
    const o = v.op;
    if (n !== o.sum) {
      o.wrong = n;
      return;
    }
    finishOp(o.kind === 'split' ? [n, o.part] : [n]);
  }
  function finishOp(outputs) {
    const o = v.op;
    if (model.reshape(o.inputs, outputs)) {
      v.op = null;
      v.flash = { time: performance.now() / 1000, values: outputs, kind: o.kind };
      const effect = v.flash;
      if (o.kind === 'split') speak?.('split', () => v.flash === effect && !v.op && v.bagOpen && !v.demo && !v.finish);
      refresh();
    }
  }
  function closeOperation() {
    v.op = null;
    refresh();
  }
  function opBack() {
    const o = v.op;
    if (o.part) operation(o.kind, o.inputs);
    else if (o.inputs.length) operation(o.kind, o.inputs.slice(0, -1));
    else closeOperation();
  }

  function add(id, label, box, action, disabled = false, drag = false, pressed) {
    const pos = typeof box === 'string' ? scene.get(box) : box;
    const b = document.createElement('button');
    Object.assign(b, { id, disabled });
    b.dataset.ink = id;
    b.setAttribute('aria-label', label);
    if (pressed !== undefined) b.setAttribute('aria-pressed', String(pressed));
    const { x, y, w, h, depth } = pos;
    b.style.cssText =
      'left:' +
      x / 9.6 +
      '%;top:' +
      y / 5.4 +
      '%;width:' +
      w / 9.6 +
      '%;height:' +
      h / 5.4 +
      '%;z-index:' +
      (depth || 10);
    const hit = { id, ...pos, disabled };
    buttons.push(hit);
    const activate = () => {
      if (!disabled && !signal.aborted) {
        focusAfter = document.activeElement === b && b.matches(':focus-visible') ? id : null;
        action();
      }
    };
    b.onpointerenter = () => {
      if (!disabled) v.over = id;
    };
    b.onpointerleave = () => {
      if (v.over === id) v.over = '';
    };
    b.onpointerdown = (e) => {
      if (disabled || !e.isPrimary || e.button !== 0) return;
      b.setPointerCapture(e.pointerId);
      v.press = id;
      if (drag) {
        const source = id.startsWith('slot-'),
          i = Number(id.split('-')[1]),
          stone = source ? v.d.ids[i] : hit.stone;
        if (stone != null)
          v.drag = {
            ...point(e),
            origin: point(e),
            from: source ? i : null,
            stone,
            pointer: e.pointerId,
            moved: false,
          };
      }
    };
    b.onpointermove = (e) => {
      if (v.press !== id) return;
      const p = point(e);
      v.over = inside(hit, p) ? id : '';
      if (v.drag?.pointer === e.pointerId) {
        const d = v.drag;
        Object.assign(d, p);
        d.moved ||= Math.hypot(p.x - d.origin.x, p.y - d.origin.y) > 6;
      }
    };
    b.onpointerup = (e) => {
      if (!e.isPrimary || v.press !== id) return;
      const d = v.drag,
        p = point(e);
      v.drag = null;
      v.press = '';
      v.over = '';
      if (d?.moved) {
        const socket = buttons.find((a) => a.id.startsWith('slot-') && inside(a, p, 5));
        const second = buttons.find((a) => a.id.startsWith('bank-') && inside(a, p));
        if (socket) place(d.stone, Number(socket.id.slice(5)));
        else if (d.from == null && second && canMerge(d.stone, second.stone))
          operation('merge', [d.stone, second.stone]);
        else if (
          d.from !== null &&
          ((v.bagOpen && inside(scene.get('mat'), p)) || inside(scene.get('bag'), p))
        ) {
          v.bagOpen = true;
          place(d.stone, null);
        }
      } else if (inside(hit, p)) activate();
    };
    b.onpointercancel = () => {
      v.press = '';
      v.drag = null;
      v.over = '';
    };
    b.onclick = (e) => {
      if (e.detail === 0) activate();
    };
    controls.appendChild(b);
  }
  function inside(b, p, margin = 0) {
    return Math.abs(b.x - p.x) <= b.w / 2 + margin && Math.abs(b.y - p.y) <= b.h / 2 + margin;
  }
  function clearSelection() {
    v.held = v.target = v.bad = v.op = v.flash = null;
    refresh();
  }
  function place(stone, slot) {
    if (model.place(stone, slot)) clearSelection();
  }
  function socket(i) {
    v.bagOpen = true;
    v.bad = null;
    if (v.held != null) place(v.held, i);
    else if (s.work.ids[i] != null) place(s.work.ids[i], null);
    else {
      v.target = v.target === i ? null : i;
      refresh();
    }
  }
  function pick(i) {
    if (v.op) {
      v.op.inputs.push(i);
      configure();
      return;
    }
    if (v.target != null) return place(i, v.target);
    v.held = v.held === i ? null : i;
    refresh();
  }
  function test() {
    const result = evaluate(v.q, v.d.ids);
    if (!result.full) return;
    v.held = v.target = null;
    v.stamp = performance.now() / 1000;
    if (!result.solved) {
      submitted?.(false);
      v.bad = result.wrong[0];
    } else {
      v.finish = model.settle(picking());
      if (v.finish) {
        submitted?.(true);
        actions.cut?.(picking().id);
        const stamp = v.stamp;
        speak?.('finished', () => !!v.finish && v.stamp === stamp, picking().id);
      }
    }
    refresh();
  }
  function toggleBag() {
    v.bagOpen = !v.bagOpen;
    v.bad = v.held = v.flash = null;
    refresh();
  }
  function bankButtons(groups) {
    const o = v.op;
    const bank = scene.get('bank');
    const n = groups.length;
    const cols = n <= 3 ? n : n === 4 ? 2 : n <= 9 ? 3 : n <= 12 ? 4 : 5;
    const rows = Math.ceil(n / cols);
    const dx = bank.w / cols,
      dy = Math.min(bank.h / rows, 106);
    v.groups = groups.map(({ value, ids }, j) => {
      const row = Math.floor(j / cols),
        len = Math.min(cols, n - row * cols);
      const id = 'bank-' + value;
      const i = ids.find((i) => !o?.inputs.includes(i));
      const selected = ids.includes(v.held) || ids.some((i) => o?.inputs.includes(i));
      const picking = o && !o.pairs && !o.answers;
      const off =
        !!picking &&
        (i == null ||
          (o.kind === 'split'
            ? !canSplit(value)
            : o.inputs.length
              ? !canMerge(o.inputs[0], i)
              : !groups.some((g) => g.ids.some((j) => canMerge(i, j)))));
      const box = {
        ...bank,
        x: bank.x + ((j % cols) - (len - 1) / 2) * dx,
        y: bank.y + (row - (rows - 1) / 2) * dy,
        w: Math.min(102, dx - 2),
        h: dy - 2,
      };
      add(
        id,
        ids.length > 1 ? value + ' · ' + ids.length + '×' : String(value),
        box,
        () => pick(i),
        off || (!!o && !picking),
        !o,
        selected,
      );
      buttons.at(-1).stone = i;
      return { id, value, count: ids.length, selected, off: off && !selected };
    });
  }
  function operationButtons() {
    const o = v.op;
    add('cancel', 'Zavřít', 'closeOp', closeOperation);
    if (o.inputs.length) add('back-op', 'Zpět', 'backOp', opBack);
    if (o.answers) {
      const line = scene.get('answers');
      o.answers.forEach((value, i) =>
        add('result-' + value, String(value), { ...line, x: line.x + (line.w / 3) * (i - 1), w: 90 }, () =>
          answerOp(value),
        ),
      );
    } else if (o.pairs) {
      const a = scene.get('parts'),
        size = o.pairs.length;
      const cols = size <= 3 ? size : size === 4 ? 2 : Math.ceil(size / 2);
      const rows = Math.ceil(size / cols),
        dx = Math.min(a.w / cols, 181);
      o.pairs.forEach(([big, small], i) => {
        const row = Math.floor(i / cols),
          len = Math.min(cols, size - row * cols);
        const b = {
          ...a,
          x: a.x + ((i % cols) - (len - 1) / 2) * dx,
          y: a.y + (row - (rows - 1) / 2) * 81,
          w: dx - 7,
          h: rows === 1 ? 92 : 74,
        };
        add('pair-' + small, big + ' a ' + small, b, () => pair(big, small));
      });
    }
  }
  function forgeButtons() {
    const locked = !!v.op || v.demo || (v.finish && !v.still && v.t - v.stamp < 1.6);
    add('journal', 'Pythiina kniha', 'book', () => actions.book(picking().id), !!locked);
    add('orders', 'Výběr krystalu', 'recipes', () => shelf(), !!locked);
    if (v.demo) {
      add('skip', 'Zpět', 'skip', () => {
        v.demo = false;
        refresh();
      });
      return;
    }
    if (v.finish) {
      if (!v.still && v.t - v.stamp < 1.6) return;
      add('take', 'K Pythii', 'take', () => actions.book(picking().id));
      add('again', 'Další brus', 'new', () => shelf());
      return;
    }
    const d = (v.d = s.work);
    const q = (v.q = { ...d.q, bank: bagOf(s) });
    add('bag', v.bagOpen ? 'Zavřít batoh' : 'Otevřít batoh', 'bag', toggleBag, !!v.op, false, v.bagOpen);
    add(
      'demo',
      'Ukázka',
      'help',
      () => {
        v.demo = true;
        v.stamp = performance.now() / 1000;
        speak?.('demo', () => v.demo);
        refresh();
      },
      !!v.op,
    );
    const g = scene.get('triangle'),
      k = q.level;
    const gap = [143, 111, 87][k],
      height = [132, 103, 80][k];
    v.nodes = q.rows.flatMap((row, r) =>
      row.map((id, i) => ({
        x: g.x + (i - (row.length - 1) / 2) * gap - r * 4,
        y: g.y + (r - (q.rows.length - 1) / 2) * height,
        w: [106, 93, 79][k],
        h: [95, 81, 67][k],
        depth: g.depth,
      })),
    );
    if (!v.op)
      q.slots.forEach((id, i) =>
        add(
          'slot-' + i,
          d.ids[i] == null ? 'Lůžko ' + (i + 1) : 'Vrátit ' + q.bank[d.ids[i]],
          v.nodes[id],
          () => socket(i),
          false,
          true,
          v.target === i,
        ),
      );
    const groups = stacks(s);
    v.groups = [];
    if (v.bagOpen && groups.length) bankButtons(groups);
    if (v.op) operationButtons();
    add(
      'merge',
      'Spojit',
      'merge',
      () => operation('merge'),
      !!v.op || !groups.some((a) => groups.some((b) => canMerge(a.ids[0], b.ids[a === b ? 1 : 0]))),
    );
    add(
      'split',
      'Rozdělit',
      'split',
      () => operation('split'),
      !!v.op || !groups.some((a) => canSplit(a.value)),
    );
    add('more', 'Jiná geoda', 'new', again, !!v.op);
    add(
      'undo',
      'Krok zpět',
      'undo',
      () => {
        model.undo();
        clearSelection();
      },
      !!v.op || !d.undo.length,
    );
    add('test', 'Brousit', 'test', test, !!v.op || d.ids.includes(null));
  }
  function shelfButtons() {
    add('journal', 'Pythiina kniha', 'book', () => actions.book(picking().id));
    add('town', model.region === 'silverpond' ? 'Do města' : 'Do vesnice', 'town', actions.town);
    if (actions.swap) add('switch', 'Vyměnit hráče', 'switch', actions.swap);
    const all = model.animals
      .filter((p) => p.known)
      .sort((a, b) => Number(model.ready(a)) - Number(model.ready(b)));
    const pages = Math.max(1, Math.ceil(all.length / 4));
    v.page = Math.min(v.page, pages - 1);
    v.list = all.slice(v.page * 4, v.page * 4 + 4);
    const shelfBox = scene.get('shelf');
    v.list.forEach((p, i) => {
      const x = shelfBox.x + (((i % 2) - 0.5) * shelfBox.w) / 2 - (i >= 2 ? 17 : 0);
      const y = shelfBox.y + ((Math.floor(i / 2) - 0.5) * shelfBox.h) / 2;
      add(
        'recipe-' + p.index,
        p.name + ' ' + p.cost,
        { ...shelfBox, x, y, w: 201, h: 123 },
        () => (model.ready(p) ? actions.book(p.id) : toForge(p)),
        !model.ready(p) && !model.canMake(p),
      );
    });
    if (pages > 1)
      for (const dir of [-1, 1]) {
        const id = dir === 1 ? 'next' : 'prev';
        add(id, dir === 1 ? 'Další' : 'Zpět', id, () => shelf((v.page + pages + dir) % pages));
      }
  }
  function refresh() {
    observe?.(v.screen === 'forge' && !v.finish ? s.work : undefined, v.demo);
    buttons = [];
    controls.replaceChildren();
    v.over = v.press = '';
    v.drag = null;
    if (v.screen === 'forge') forgeButtons();
    if (v.screen === 'shelf') shelfButtons();
    v.buttons = Object.fromEntries(buttons.map((b) => [b.id, b]));
    if (focusAfter) document.getElementById(focusAfter)?.focus({ preventScroll: true });
    focusAfter = null;
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.repeat || root.inert) return;
      if (e.key === 'Escape') {
        if (v.op) closeOperation();
        else if (v.demo) {
          v.demo = false;
          refresh();
        } else if (v.held != null || v.target != null) {
          v.held = v.target = null;
          refresh();
        } else if (v.screen === 'shelf') actions.town();
        else shelf();
      }
    },
    { signal },
  );
  window.addEventListener(
    'blur',
    () => {
      v.press = '';
      v.over = '';
      v.drag = null;
    },
    { signal },
  );
  const render = paint(art.getContext('2d'), pictures, v, s, model, picking);
  const initial = model.animals.find((p) => p.id === actions.petId);
  if (initial && model.canMake(initial)) toForge(initial);
  else shelf();
  return (t) => {
    v.t = t;
    v.still = reduced.matches;
    if (v.finish && !v.buttons.take && (v.still || t - v.stamp >= 1.6)) refresh();
    render();
  };
}
