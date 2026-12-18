import type { AppearanceColor } from '../appearance/appearance';

const tau = Math.PI * 2;
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
type Pen = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;

/** The head steers first. The bend travels towards the fork in the tail. Each lobe has
 * a flexible tip, with the longer upper ray trailing the shorter one through turns. */
export class RuneFishRig {
    private age = 0;
    private beat: number;
    private stroke = 0;
    private startle = 0;
    private speed = 0;
    private heading = 0;
    private face = 1;
    private turn = 0;
    private blinkAt: number;
    constructor(
        private tone: AppearanceColor,
        seed: number,
    ) {
        this.beat = seed * 2.33;
        this.blinkAt = 1.65 + ((seed * 1.79) % 3);
    }
    strike() {
        this.stroke = 1;
    }
    hit() {
        this.startle = 1;
    }
    advance(dt: number, vx: number, vy: number, direction?: number) {
        const speed = clamp(Math.hypot(vx, vy) / 420, 0, 1);
        this.age += dt;
        this.speed += (speed - this.speed) * (1 - Math.exp(-dt * 9));
        this.beat += dt * (4.4 + 10 * this.speed + this.stroke * 8 + this.startle * 4);
        this.stroke = Math.max(0, this.stroke - dt * 1.83);
        this.startle = Math.max(0, this.startle - dt * 3);
        if (direction || Math.abs(vx) > 18) this.face = direction || Math.sign(vx);
        const angle = Math.atan2(vy, Math.abs(vx) + 60);
        this.heading += (clamp(angle, -0.84, 0.84) - this.heading) * (1 - Math.exp(-dt * 7));
        const goal = this.face < 0 ? Math.PI : 0;
        this.turn += clamp(goal - this.turn, -dt * 11, dt * 11);
        if (this.age - this.blinkAt > 0.17) this.blinkAt += 3.1 + 0.85 * Math.sin(this.beat);
    }

    /** Coordinates in the meridian of the fish. The spine gives a separate position
     * and orientation to each fin so the two sides can cross in depth. */
    draw(c: Pen) {
        const speed = this.speed,
            b = this.beat,
            t = this.age;
        const yaw = Math.cos(this.turn),
            foreshortening = Math.abs(yaw);
        const side = yaw < 0 ? -1 : 1;
        const sine = Math.sin(this.turn);
        const bend = (6 + 9 * speed) * Math.sin(b - 1.6);
        const fork = -37 + 13 * sine + 3 * Math.cos(2 * b);
        const lean = 0.16 * Math.cos(b - 2.1) - 0.21 * sine;
        const tilt = this.heading + this.startle * 0.35 - 0.28 * Math.sin(this.stroke * tau);
        const ink = '#75301d',
            orange = '#ff7513',
            snow = '#fff6e9';
        const grad = (x1: number, y1: number, x2: number, y2: number, ...tones: string[]) => {
            const g = c.createLinearGradient(x1, y1, x2, y2);
            tones.forEach((v, i) => g.addColorStop(i / (tones.length - 1), v));
            return g;
        };
        function path(d: string | Path2D, color?: Paint, edge?: Paint, width = 2) {
            const p = typeof d === 'string' ? new Path2D(d) : d;
            if (color) {
                c.fillStyle = color;
                c.fill(p);
            }
            if (edge) {
                c.strokeStyle = edge;
                c.lineWidth = width;
                c.stroke(p);
            }
        }
        function spot(x: number, y: number, rx: number, ry: number, fill: Paint) {
            c.fillStyle = fill;
            c.beginPath();
            c.ellipse(x, y, rx, ry, 0, 0, tau);
            c.fill();
        }
        const rune = (d: string, w: number) => {
            path(d, undefined, this.tone.dark, w + 2.7);
            path(d, undefined, this.tone.hex, w + 1);
            path(d, undefined, '#fffcdf', w * 0.26);
        };
        c.save();
        c.lineJoin = 'round';
        c.lineCap = 'round';
        c.translate(0, 2.1 * Math.sin(t * 2.7) - this.stroke * 3);
        c.scale(side, 1);
        c.rotate(tilt);
        c.save();
        c.scale(0.18 + 0.82 * foreshortening, 1);
        // Caudal rays and webbing share a joint at the tail stock.
        c.save();
        c.translate(fork, bend);
        c.rotate(lean);
        for (const v of [-1, 1]) {
            c.save();
            c.scale(1, v);
            const up = v === -1;
            const tx = (up ? -59 : -55) + 6 * Math.sin(b - 2.5 + v * 0.45);
            const ty = (up ? 35 : 29) + 8 * Math.sin(b - 3.1) * v;
            const roll = 9 * Math.sin(b - 2.6) * v;
            const fin = new Path2D(`M5 -4 C-11 -7 -12 ${31 + roll} -35 ${ty - 5}
                Q${tx + 3} ${ty - 9} ${tx} ${ty} Q${tx - 8} ${8 + roll} -29 ${6 + roll * 0.5}
                Q-14 -1 4 -4Z`);
            path(fin, grad(0, 0, tx, ty, '#f16206', '#ffa12a', '#ffe2d4', '#fffefc', '#cfbdde'), ink, 2.2);
            c.save();
            c.clip(fin);
            for (let j = 0; j < 4; j++) {
                const end = ty - 5 - j * 7;
                path(
                    `M3 -4 C-18 1 -11 ${end + roll + 5} ${tx - 4} ${end}`,
                    undefined,
                    j % 2 ? '#e98e588f' : '#ffffffcc',
                    1.45,
                );
            }
            c.restore();
            if (up) rune('M1 -1 Q-16 0 -19 14 Q-11 5 -4 5', 2);
            c.restore();
        }
        c.restore();
        // Dorsal and ventral fins.
        const dorsal = -47 + 4 * Math.sin(b - 0.7);
        path(
            `M17 -22 Q0 ${dorsal} -18 ${dorsal + 1} Q-11 -39 -29 -14 L4 -11Z`,
            grad(5, -16, -14, dorsal, orange, '#ffc586', snow),
            ink,
        );
        for (let i = 0; i < 4; i++)
            path(`M${9 - i * 9} -17 Q-4 -28 ${-11 - i * 2} ${dorsal + 4 + i * 5}`, undefined, '#cd6932', 1.3);
        path(
            `M11 16 Q-4 41 -21 ${31 + bend * 0.28} Q-10 27 -12 12Z`,
            grad(3, 14, -15, 33, orange, snow),
            ink,
        );
        const body = new Path2D(`M53 -20 C21 -39 -19 -27 ${fork - 2} ${bend - 5}
            Q${fork - 8} ${bend} ${fork - 1} ${bend + 6} C-11 29 24 40 56 18Z`);
        path(body, grad(0, -29, 0, 29, '#ffe876', '#ff9d06', '#ff7111', '#ee520c', '#fff4dc'), ink, 2.6);
        c.save();
        c.clip(body);
        path(
            `M${fork} ${bend + 3} Q-2 23 43 12 V40 H-58Z`,
            grad(0, 9, 0, 30, '#ffaf55', '#fffdf1', '#d8b8b4'),
        );
        c.beginPath();
        for (let i = 0; i < 6; i++)
            for (let j = 0; j < 6; j++) {
                const u = 27 - i * 10 + (j % 2) * 5;
                const y = -21 + j * 8 + bend * Math.max(0, (22 - u) / 62) ** 2;
                c.moveTo(u, y);
                c.quadraticCurveTo(u - 10, y + 4, u, y + 8);
            }
        c.strokeStyle = '#ffecaca6';
        c.lineWidth = 1.5;
        c.stroke();
        c.globalAlpha = 0.6 + 0.2 * Math.cos(t * 2);
        spot(8, -20, 17, 3, '#fffaae');
        c.globalAlpha = 1;
        rune(`M24 13 L3 -12 L-12 1 L-2 10 L5 3 L1 0 M3 -12 Q-20 1 ${fork + 4} ${bend}`, 4.1);
        c.restore();
        c.restore();

        // Far pectoral fin, cheek and pointed ears project forward when turning.
        const hx = 55 * foreshortening;
        c.translate(hx, -1.7 * Math.sin(b - 0.1));
        const ear = (x: number, y: number, mirror: number) => {
            c.save();
            c.translate(x, y);
            c.scale(mirror, 1);
            c.rotate(0.047 * Math.sin(b + 0.65 * mirror) + this.startle * 0.6);
            path(
                'M-16 0 Q-18 -14 -26 -30 Q-5 -26 6 -4Z',
                grad(-10, 1, -20, -28, '#eb5413', '#ffad25', '#ffefd9'),
                ink,
                2.4,
            );
            path(
                'M-13 -6 Q-15 -15 -20 -24 Q-6 -19 0 -5Z',
                grad(-14, -24, -10, -4, snow, '#fcb088', '#bf6040'),
            );
            path('M-14 -9 L-14 -15 L-9 -10 L-8 -14 L-5 -6', snow);
            c.restore();
        };
        ear(11 + 3 * sine, -14, -0.94);
        const bob = 0.24 * Math.sin(b + 1.4);
        c.save();
        c.translate(11, 17);
        c.rotate(-0.25 - bob);
        c.scale(0.54, 0.75);
        path('M-4 -3 Q-19 8 -11 29 Q13 14 8 0Z', grad(0, 1, 1, 23, orange, snow), ink);
        c.restore();
        path(
            'M-30 -6 Q-23 -29 -1 -26 Q18 -28 27 -7 L33 8 Q27 25 3 26 Q-23 27 -34 9Z',
            grad(0, -28, 3, 22, '#fff787', '#ffad18', '#ff7b13', '#db4a0b'),
            ink,
            2.6,
        );
        ear(-13, -12, 1.08);
        const chin = new Path2D(
            'M33 8 Q20 6 13 10 Q5 5 -4 9 Q-22 8 -37 1 Q-36 8 -27 12 L-37 12 Q-30 20 -20 20 L-25 23 Q-8 29 3 26 Q26 26 33 8Z',
        );
        path(chin, grad(0, 5, 0, 26, '#fffaff', '#ffffeb', '#e9c6c2'), ink, 1.8);
        path('M-32 10 L-24 13 L-29 17 Q-12 18 -6 15', snow);
        path('M-19 2 L-9 5 L-19 5 L-25 2Z', this.tone.hex);
        rune('M2 -20 L7 -13 L15 -21 M6 -23 L9 -20', 2.55);
        const blink = clamp(Math.abs(t - this.blinkAt) * 12, 0.07, 1);
        const eye = (x: number, y: number, mirror: number) => {
            c.save();
            c.translate(x, y);
            c.scale(mirror, 1);
            path('M-10 -5 Q-2 -15 5 -7 Q-2 -10 -10 -5', snow);
            c.scale(1, blink);
            path('M-10 -2 Q-6 -2 -5 -4 Q2 -9 7 3 Q-6 10 -10 -2Z', '#381123', '#401325', 1.5);
            spot(0.5, 1.5, 4.7, 5.1, grad(0, -3, 0, 6, '#792013', '#ef7114', '#ffef54'));
            spot(1, 0, 2.9, 4, '#210f25');
            spot(2.6, -1.4, 1.7, 1.85, 'white');
            spot(-1.6, 3, 0.8, 0.8, snow);
            c.restore();
        };
        eye(-2 - 10 * sine, 0, 1);
        eye(21 - 9 * sine, -1, -(0.65 + 0.35 * sine));
        const nose = 20 - 19 * sine;
        c.save();
        c.translate(nose, 10);
        path('M-5 -1 Q-1 -5 5 -2 Q4 2 .3 3 Q-3 3 -5 -1Z', '#381827', '#361323', 1.3);
        spot(-1.4, -1.4, 1.5, 0.75, '#e0afd1');
        path('M.3 2 Q-5 9 -14 5 Q-4 14 2 6 Q7 9 9 4 Q5 7 .3 2', '#54202a');
        c.restore();
        // Paired sculling strokes change pitch as she accelerates.
        c.save();
        c.translate(-24, 17);
        c.rotate(bob - 0.32 * speed);
        c.scale(0.89 + 0.14 * Math.sin(b), 1);
        path(
            'M0 0 C-11 0 -20 7 -26 26 Q-2 23 6 4Z',
            grad(0, 2, -20, 24, '#ed5f09', '#ffc084', '#fffce5'),
            ink,
        );
        path('M0 3 Q-11 10 -20 21 M2 4 Q-4 15 -14 20', undefined, '#e1864d', 1.3);
        c.restore();
        c.restore();
    }
}
