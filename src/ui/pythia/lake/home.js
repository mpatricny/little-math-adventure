// Every landmark has one visible cause and one destination. The same light ceiling
// is used for 3 and 6 turns. Strokes and caustics never transform the character artwork.
import motion from '../lake-motion.json';
import { toWheel } from './wheel';
import { landscape } from './landscape';
import { halo, star, ripple } from '../scenery';
import { ease } from '../RitualProgress';
import { current, glint, air, school, spill } from './water';
const tau = 2 * Math.PI;
const lanes = [
    '',
    'M812 516 Q1100 543 1206 360 Q1263 296 1349 312',
    'M812 516 C963 635 1184 518 1173 411 Q1167 322 1287 278 T1445 192',
    'M812 516 C940 574 1098 463 1139 389 Q1198 279 1397 316',
    'M812 516 C953 476 1045 544 1157 415 S1395 370 1396 199',
    'M812 516 C705 407 893 368 920 223 Q972 306 1076 226 Q1154 306 1213 225',
    'M812 516 C994 524 1041 351 1228 298 S1431 309 1485 203 C1554 83 1458 16 1365 58 S1280 208 1359 219 C1411 226 1429 156 1383 147 Q1353 140 1365 169',
    'M812 516 C733 623 528 582 460 448 C409 348 305 358 221 301 Q178 267 180 214',
];
const spray = 'M1190 351 C1052 352 817 265 601 341 S348 533 257 409';
const shoal = 'M1320 452 C1130 618 918 390 729 539 S380 414 226 426';
const bellPath = 'M1213 220 Q1204 333 1014 302 C783 269 683 300 628 105';
const trail = 'M1366 168 C1190 178 1138 317 912 276 S504 173 362 378 Q304 472 127 502';
const flare = 'M1466 93 C1330 243 1186 218 1091 336 Q991 468 812 516';
function effects({ c, local, pet, motes, path, perch }) {
    function lamps(t, k) {
        for (const [j, [x, y]] of [
            [1251, 202],
            [1353, 199],
            [1461, 193],
        ].entries()) {
            const v = ease(k * 3 - j);
            if (!v) continue;
            local(x, y, () => {
                const bright = c.createLinearGradient(0, -95, 0, 1);
                bright.addColorStop(0, '#fc7c19');
                bright.addColorStop(0.59, '#ffb52e');
                bright.addColorStop(1, '#ffed86');
                c.globalAlpha = v;
                const wave = new Path2D('M-33 0 V-49 C-33 -109 33 -109 33 -49 V-1Z');
                path(wave, bright, '#a35816', 3);
                c.clip(wave);
                path('M-12 -103 V-2 M12 -103 V-2 M-40 -46 H42', '', '#a65417', 4.2);
                path('M-15 -103 V-3 M9 -103 V-3 M-40 -43 H42', null, '#ffe58f', 1.8);
            });
            glint(c, x, y - 37, 105, t, '#ffc347', v, j);
            spill(c, x - 17, y + 44, 9, 65, t, v, -14);
            glint(c, x - 23, y + 108, 37, t, '#9bfff2', v, j);
            for (let f = 0; f < 3; f++)
                ripple(c, x - 26, y + 110, 60, (t * 0.52 + 0.38 * f + j * 0.19) % 1, '#ffedb9');
        }
    }
    function sluice(t, k) {
        if (!k) return;
        local(1398, 121, () => {
            c.rotate(5.2 * k);
            c.beginPath();
            c.arc(0, 0, 25, 0, tau);
            c.fillStyle = '#704114';
            c.fill();
            c.strokeStyle = '#ffcd68';
            c.lineWidth = 4;
            c.stroke();
            for (let i = 0; i < 8; i++) {
                c.rotate(tau / 8);
                path('M0 0 H24', null, '#fbc468', 3);
            }
            glint(c, 0, 0, 34, t, '#80eaff', k);
        });
        const top = 304 - 66 * k;
        const under = c.createLinearGradient(0, top, 0, 309);
        under.addColorStop(0, '#06182c');
        under.addColorStop(0.5, '#024560');
        under.addColorStop(1, '#20a8c0');
        c.fillStyle = under;
        c.fillRect(1306, top, 187, 305 - top);
        c.fillStyle = '#463124';
        c.fillRect(1306, top - 5, 187, 8);
        c.fillStyle = '#feaf3a';
        c.fillRect(1306, top - 4, 187, 2);
        for (let i = 0; i < 9; i++) {
            const x = 1313 + i * 21;
            c.beginPath();
            c.arc(x, top, 2.4, 0, tau);
            c.fillStyle = '#ffd07e';
            c.fill();
            spill(c, x, top + 6, 21, 316 - top, t + 0.41 * i, k, 4 * Math.cos(i));
        }
        air(c, 1343, 379, 142, 128, t, 26, 10, k);
        for (let n = 0; n < 6; n++) ripple(c, 1390, 319 + n * 4, 144, (t * 0.34 + 0.21 * n) % 1, '#ccfffd');
    }
    function stringOfPearls(t, k) {
        const jewels = [
            [1396, 197],
            [1261, 178],
            [1168, 193],
            [1054, 155],
            [949, 174],
            [702, 200],
            [586, 166],
            [418, 84],
            [100, 307],
            [64, 378],
        ];
        for (const [i, [x, y]] of jewels.entries()) {
            const power = ease(k * jewels.length - i);
            glint(c, x, y, i ? 46 : 123, t, '#ff85b4', power, i);
            if (power > 0.3 && i !== 0) ripple(c, x, y + 120, 48, (i / 7 + t * 0.27) % 1, '#ffc6ed');
        }
        if (k) {
            current(c, spray, t, k, '#ffbfe7', 0.76, 0.7);
            for (let i = 0; i < 30; i++) {
                const v = (t * 0.081 + i * 0.618) % 1;
                c.save();
                c.globalAlpha = k * Math.sin(v * Math.PI);
                c.translate(1387 + Math.sin(i * 37.22 + t * 0.7) * 108, 222 - v * 185);
                c.rotate(i + t * 2);
                c.beginPath();
                c.ellipse(0, 0, 7, 3, 0, 0, tau);
                c.fillStyle = i % 3 ? '#ff8cb4' : '#fff6d8';
                c.fill();
                c.restore();
            }
        }
    }
    function depth(t, i, k, lit) {
        if (i === 5) {
            for (const [j, x] of [917, 1076, 1212].entries()) {
                const p = ease(k * 3 - j);
                glint(c, x, 206, 62, t, '#ffd77b', p, j);
                glint(c, x + 18, 261, 39, t, '#8de6fb', p, j);
                if (p) air(c, x, 284, 40, 164, t, 11, 6, p);
            }
            current(c, bellPath, t, ease((k - 0.38) * 1.62), '#ffdf95', 0.94, 0.98, true);
            glint(c, 621, 100, 72, t, '#ffe7a4', ease((k - 0.84) * 6.25));
        } else if (i === 6) {
            for (const [j, [x, y]] of [
                [1458, 222],
                [1474, 112],
                [1411, 69],
                [1371, 164],
            ].entries()) {
                glint(c, x, y, 60, t, '#e1a1ff', ease((lit - 1.6) * 2.8 - j), j);
            }
            current(c, trail, t, ease((k - 0.33) * 1.5), '#d0a1ff', 0.91, 0.92, true);
            glint(c, 125, 498, 85, t, '#ffc057', ease((k - 0.78) * 5));
        } else {
            // The current runs from the new heart back to the guardian.
            glint(c, 1467, 95, 89, t, '#b1fdff', ease(lit - 1.4));
            current(c, flare, t, k, '#9aefff', 0.97, 0.91, true);
            glint(c, 181, 218, 87, t, '#ffdd8d', ease((k - 0.75) * 4));
            if (k) school(c, lanes[7], t, k, 11, 1.35);
        }
    }
    // The final fronds grow along opposite banks instead of passing through a face.
    const trails = [
        'M401 491 Q321 495 258 455 C204 425 138 491 86 441 Q40 397 65 329',
        'M1260 476 Q1298 384 1412 347 Q1574 289 1613 186 C1625 137 1604 112 1581 85',
    ];
    function banks(t, a, k, duo) {
        if (!k) return;
        for (const [side, d] of trails.entries()) {
            const v = duo ? ease(2 * k - side) : ease(k);
            if (!v) continue;
            current(c, d, t, v, '#3effc9', 1.25, 1);
            const leaves = side
                ? [
                      [1304, 405, 3.98],
                      [1336, 382, 5.1],
                      [1381, 359, 4.24],
                      [1437, 336, 5.3],
                      [1476, 318, 4.53],
                      [1538, 288, 5.9],
                      [1586, 239, 4.35],
                      [1603, 211, 5.74],
                      [1614, 164, 3.56],
                      [1608, 127, 5.84],
                  ]
                : [
                      [355, 486, 4.07],
                      [321, 482, 4.64],
                      [282, 466, 3.69],
                      [245, 450, 4.25],
                      [195, 452, 2.4],
                      [157, 458, 3.86],
                      [106, 451, 2.1],
                      [78, 427, 3.8],
                      [60, 391, 3.55],
                      [58, 362, 4.47],
                  ];
            for (const [n, [x, y, angle]] of leaves.entries()) {
                const f = ease(v * leaves.length - n);
                if (!f) continue;
                local(x, y, () => {
                    c.globalAlpha = f;
                    c.rotate(angle + 0.04 * Math.sin(t * 2 + n));
                    c.scale(f, f);
                    path('M0 0 Q11 -16 38 0 Q18 18 0 0Z', '#13cc98', '#aeffed', 2);
                    path('M0 0 Q20 1 36 0', null, '#e1fff6', 1.6);
                });
                if (n % 3 === 0) glint(c, x, y, 23, t, a.tint, f, n);
            }
        }
    }
    function wake(t, lit, release, phase) {
        toWheel(c, Math.max(0, phase - 1.6), release);
        if (lit > 1) {
            const f = ease(lit - 1);
            c.save();
            c.globalCompositeOperation = 'screen';
            for (let i = 0; i < 8; i++) {
                const k = (i * Math.PI) / 4 - Math.PI / 2 + Math.max(0, phase - 1.6) * release * 0.61;
                const x = 1395 + 81 * Math.cos(k),
                    y = 221 + 81 * Math.sin(k);
                c.globalAlpha = ease(f * 8 - i) * (0.76 + 0.22 * Math.sin(2 * t + i));
                halo(c, x, y, 41, '#53ffea', 0.84);
                star(c, x, y, 9, '#fffdce');
            }
            c.restore();
        }
    }
    return function drawHome(a, t, lit, k, phase, z, duo) {
        const i = a.index;
        if (z === 'back') {
            if (i < 5) {
                motes(t, 390, 198, 147, 94, 12);
                motes(t, 1168, 265, 80, 74, 9);
                for (let j = 0; j < 5; j++)
                    ripple(
                        c,
                        324 + 223 * j,
                        665 - 44 * Math.cos(t + j),
                        64,
                        (j * 0.37 + t * 0.17) % 1,
                        '#c7edff',
                    );
            } else {
                air(c, 157, 790, 135, 674, t, 29, 8, 0.7);
                air(c, 1508, 756, 121, 655, t, 23, 9, 0.75);
                air(c, 920, 308, 320, 280, t, 17, 6, 0.45);
            }
            if (i === 0) {
                wake(t, lit, k, phase);
                return;
            }
            const [fx, fy] = [
                [0, 0],
                [1348, 287],
                [1453, 135],
                [1396, 122],
                [1396, 198],
                [1074, 181],
                [1370, 160],
                [1462, 95],
            ][i];
            glint(c, fx, fy, 50, t, a.tint, ease(lit - 1));
            if (k) current(c, lanes[i], t, ease(k * 1.41), a.tint, 1.08, 0.96, i >= 5);
            if (i === 1) lamps(t, k);
            if (i === 2) {
                school(c, shoal, t, k, 14, 1.51);
                glint(c, 1453, 138, 88, t, '#ffd164', k);
                glint(c, 1551, 119, 55, t, '#9bfbff', k);
                for (let n = 0; n < 3; n++) ripple(c, 1411, 550, 180, (t * 0.37 + 0.33 * n) % 1, '#cefffe');
            }
            if (i === 3) sluice(t, k);
            if (i === 4) stringOfPearls(t, k);
            if (i >= 5) depth(t, i, k, lit);
            return;
        }
        banks(t, a, Math.max(0, lit - 2), duo);
        const {
            x,
            width: w,
            height: h,
            data: { footing: kind },
        } = perch;
        const y = perch.y + h / 2;
        if (k) halo(c, x, y - h * 0.51, h * 0.79, a.tint, 0.4 * k);
        pet(x, y, w, h, t, kind);
        if (i === 2 || i === 4) {
            for (let n = 0; n < 10; n++) {
                const u = (t * 0.47 + n * 0.113) % 1,
                    F = Math.sin(Math.PI * u);
                const xx = x + w * (n % 2 ? -0.45 : 0.33) + u * (n % 2 ? -1 : 1) * 44;
                const yy = y - 20 - F * (14 + n * 4);
                c.save();
                c.globalAlpha = 0.6 * F;
                c.fillStyle = '#bcffff';
                c.beginPath();
                c.ellipse(xx, yy, 1.5 + (n % 3), 3 + (n % 3) * 2, -0.8, 0, tau);
                c.fill();
                c.restore();
            }
        }
        if (i === 3 || i > 4) air(c, x, y + 34, w * 0.52, h * 0.63, t, 12, 8, 0.61);
        if (k > 0.23) motes(t, x, y - h * 0.4, 154, h * 0.64, 13);
    };
}

export function lakeHabitat(c, art, site, layout, backgroundWidth) {
    const perch = layout.residents.get(site.biome),
        pearlHost = layout.pearl;
    const sheet = art['idle-' + site.petId],
        m = motion[site.petId];
    const location = { index: site.prop, tint: site.color };
    const local = (x, y, f) => {
        c.save();
        c.translate(x, y);
        f();
        c.restore();
    };
    function path(d, fill, stroke, w = 3) {
        const p = typeof d === 'string' ? new Path2D(d) : d;
        if (fill) {
            c.fillStyle = fill;
            c.fill(p);
        }
        if (stroke) {
            c.lineWidth = w;
            c.lineCap = 'round';
            c.lineJoin = 'round';
            c.strokeStyle = stroke;
            c.stroke(p);
        }
    }

    function motes(t, x, y, w, h, n) {
        c.save();
        c.globalCompositeOperation = 'screen';
        for (let i = 0; i < n; i++) {
            const phase = (i * 0.48614 + t * 0.22) % 1;
            const X = x + Math.sin(i * 37.18 + Math.sin(t * 0.91 + i) * 0.3) * w;
            const Y = y + h * (1 - phase * 2);
            c.globalAlpha = 0.78 * Math.sin(phase * Math.PI);
            halo(c, X, Y, 15, '#ffec93', 0.72);
            star(c, X, Y, 3 + (i % 5), '#fffddf');
        }
        c.restore();
    }

    function pet(x, y, w, h, t, ground) {
        const scale = Math.min(w / m.span, h / m.height),
            sw = m.span * scale,
            sh = m.height * scale;
        const water = ground === 'wave';
        if (ground !== 'float') {
            local(x, y - 4, () => {
                c.scale(1, 0.22);
                halo(c, 0, 0, sw * 0.69, '#052631', water ? 0.57 : 0.88);
                if (!water) halo(c, 0, 0, sw * 0.51, '#170e15', 0.86);
            });
        }
        if (water) for (let f = 0; f < 3; f++) ripple(c, x, y, sw * 0.69, (t * 0.29 + f / 3) % 1, '#e1fff6');
        const half = (m.end - m.start) / 4;
        const f = half - Math.abs(half - (Math.floor(t * 6) % (half * 2))),
            cell = sheet.width / 4;
        local(x, y - (water ? sh * 0.055 : 0), () => {
            c.shadowColor = water ? '#00213a9c' : '#100d1690';
            c.shadowBlur = 12;
            c.shadowOffsetY = 5;
            c.drawImage(
                sheet,
                (f % 4) * cell,
                Math.floor(f / 4) * cell,
                cell,
                cell,
                -m.anchor[0] * scale,
                -m.anchor[1] * scale,
                scale * m.source,
                scale * m.source,
            );
        });
    }
    const draw = effects({ c, local, pet, motes, path, perch });
    const backdrop = landscape(c, art['lake-' + site.biome], layout.terrain.get(site.biome), site.biome, backgroundWidth);
    return (t, fraction, k, elapsed, layer, coop) => {
        c.save();
        if (layer === 'back') backdrop(t, fraction);
        draw(location, t, fraction * 3, k, elapsed, layer, coop);
        if (site.unlock === 'heart' && layer === 'back') {
            const pearl = art['lake-pearl'];
            const r = Math.min(pearlHost.width, pearlHost.height) / 2 + 26 * fraction + 18 * k;
            const x = pearlHost.x,
                y = pearlHost.y + Math.sin(t * 2) * 4;
            halo(c, x, y, r * 1.6, '#76edff', 0.24 + fraction * 0.42);
            c.drawImage(pearl, x - r, y - r, 2 * r, (2 * r * pearl.height) / pearl.width);
        }
        c.restore();
    };
}
