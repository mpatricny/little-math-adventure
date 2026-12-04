import { SWAY_MAP, type BackdropProfile, type BackdropRegion } from './LivingBackdropModel';

/**
 * Fragment shader of a living backdrop (WebGL 1 / GLSL ES 1.00), assembled from the blocks a
 * profile actually uses, so a scene compiles and pays for nothing it does not show.
 *
 * It repaints the background artwork every frame: plants and smoke sway by bending the texture
 * lookup, patches of light drift over leaves and ground, wind runs through grass and painted
 * lights breathe. Everything is driven by wrapped phases from JavaScript, so precision never
 * degrades with play time.
 *
 * iChannel0 artwork · iChannel1 sway map · iChannel2 soft noise · iChannel3 sky map
 * (encodings: see LivingBackdropModel).
 */
export type BackdropBlock = 'sway' | 'sky' | 'dapple' | 'dappleRegion' | 'dappleTone' | 'glows' | 'gust' | 'water' | 'arena' | 'debug';

export function backdropBlocks(profile: BackdropProfile, debug = false): BackdropBlock[] {
    const blocks: BackdropBlock[] = [];
    if (profile.sway) blocks.push('sway');
    if (profile.sky) blocks.push('sky');
    if (profile.dapple) blocks.push('dapple');
    if (profile.dapple?.region) blocks.push('dappleRegion');
    if (profile.dapple?.tone) blocks.push('dappleTone');
    if (profile.glows?.length) blocks.push('glows');
    if (profile.gust) blocks.push('gust');
    if (profile.water) blocks.push('water');
    if (profile.arena) blocks.push('arena');
    if (debug) blocks.push('debug');
    return blocks;
}

const HEADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 resolution;
uniform sampler2D iChannel0;
uniform vec2 uArt;          // artwork size in profile pixels
uniform vec4 uPhase;        // sway slow, sway fast, dapple A, dapple B

varying vec2 fragCoord;

const float TAU = 6.28318530718;
const float NOISE_RANGE = 6.0;

// 1 inside the rectangle (x0, y0, x1, y1), fading to 0 over 2 * feather pixels at each edge.
float box(vec2 p, vec4 b, float feather) {
    return smoothstep(b.x - feather, b.x + feather, p.x) * (1.0 - smoothstep(b.z - feather, b.z + feather, p.x))
         * smoothstep(b.y - feather, b.y + feather, p.y) * (1.0 - smoothstep(b.w - feather, b.w + feather, p.y));
}
`;

const DECLARE: Partial<Record<BackdropBlock, string>> = {
    arena: `
uniform sampler2D uArenaMask;
uniform vec2 uArenaOrigin;
uniform vec4 uArenaControl; // sunlight, lamp pulse, activity intensity, stained-glass share
uniform vec4 uArenaPhase;
uniform vec4 uArenaFloor; // idle level; remaining slots reserved
uniform vec4 uArenaPointer; // artwork x/y, radius, hover strength
uniform vec4 uArenaImpact; // artwork x/y, radius, envelope
uniform vec3 uArenaImpactColor;
uniform float uArenaLampImpact;
float shaft(float theta, float center, float width) {
    float d = (theta - center) / width;
    return exp(-d * d);
}
`,
    water: `
uniform sampler2D uSurfaceMask;
uniform vec4 uWater;       // horizon, surface refraction, surface contrast, falling-water refraction
uniform float uFlowContrast;
uniform vec4 uWaterPhase;  // wrapped cycles: broad ripples, fine ripples, downward current, fire
`,
    sway: `
uniform sampler2D iChannel1;
uniform vec4 uSwayMap;      // amplitude stored as 1.0, phase min, phase range, displacement limit
uniform float uSwayLag;     // lag in radians stored as 1.0
`,
    sky: `
uniform sampler2D iChannel3;  // top half: the sky without its clouds, bottom half: how open the sky is around each spot
uniform vec4 uSkyBox;
uniform float uSkyFeather;
uniform vec3 uSkyCloud;       // the lightest cloud colour
uniform vec3 uSky;            // how far the clouds have travelled in pixels, colour tolerance from, to

// x: how surely a colour is sky or cloud rather than something in front, y: how much of it is cloud.
vec2 skyKey(vec3 c, vec3 clear) {
    vec3 toCloud = uSkyCloud - clear;
    float amount = clamp(dot(c - clear, toCloud) / max(dot(toCloud, toCloud), 0.0004), 0.0, 1.2);
    return vec2(1.0 - smoothstep(uSky.y, uSky.z, length(c - clear - amount * toCloud)), amount);
}
`,
    dapple: `
uniform sampler2D iChannel2;
uniform float uDapple;      // how far the light patches brighten and darken
`,
    dappleRegion: `
uniform vec4 uDappleBox;
uniform float uDappleFeather;
`,
    dappleTone: `
uniform vec3 uDappleTone;     // colour axis that tells lit ground from sky
uniform vec2 uDappleToneEdge;
`,
    glows: `
uniform vec4 uGlow0;        // x, y, radius x, radius y
uniform vec4 uGlow0Color;   // rgb premultiplied by its pulse, a = bright core weight
uniform vec4 uGlow1;
uniform vec4 uGlow1Color;
uniform vec2 uGlowGain;     // how far each glow currently dims (-) or brightens (+) the painting under it

float glowShape(vec2 p, vec4 shape) {
    vec2 d = (p - shape.xy) / shape.zw;
    return dot(d, d);
}

vec3 glow(vec2 p, vec4 shape, vec4 tint) {
    float q = glowShape(p, shape);
    return tint.rgb * (exp(-q) + tint.a * exp(-10.8 * q));
}
`,
    gust: `
uniform vec4 uGust;         // waves per pixel along x and along y, bend in pixels, brightness swing
uniform vec4 uGustPhase;    // three travelling waves and the fine shiver (0..1 each)
uniform vec4 uGustBox;
uniform float uGustFeather;
`,
};

/** Runs before the artwork is read: everything here bends the lookup. */
const BEND: Array<[BackdropBlock, string]> = [
    ['water', `
    vec3 surfaceMask = texture2D(uSurfaceMask, uv).rgb;
    float perspective = clamp((p.y - uWater.x) / max(uArt.y - uWater.x, 1.0), 0.14, 1.0);
    float rippleAt = p.y / (5.0 + 8.0 * perspective) + p.x / 180.0;
    float ripple = 0.58 * sin(TAU * (rippleAt - uWaterPhase.x))
                 + 0.27 * sin(TAU * (rippleAt * 1.81 + uWaterPhase.y) + p.x / 43.0)
                 + 0.15 * sin(TAU * (rippleAt * 3.17 - 2.0 * uWaterPhase.x));
    float streamPhase = 2.8 * sin(p.x / 8.3) + 1.7 * sin(p.x / 3.7);
    float falling = 0.62 * sin(TAU * (p.y / 25.0 - uWaterPhase.z) + streamPhase)
                  + 0.26 * sin(TAU * (p.y / 13.0 - 2.0 * uWaterPhase.z) + p.x / 3.1)
                  + 0.12 * sin(TAU * (p.y / 39.0 - 3.0 * uWaterPhase.z) - streamPhase);
    float flame = sin(TAU * (p.y / 15.0 + uWaterPhase.w) + p.x / 7.0);
    bend += surfaceMask.r * uWater.y * vec2(ripple, 0.32 * ripple * perspective);
    bend += surfaceMask.g * uWater.w * vec2(0.16 * falling, falling);
    bend += surfaceMask.b * vec2(1.7 * flame, 2.2 * sin(TAU * uWaterPhase.w + p.y / 11.0));
`],
    ['sway', `
    // Plants and smoke: bend the lookup. Roots stay put, tips lag behind like a wave running up the stem.
    vec3 sway = texture2D(iChannel1, uv).rgb;
    float amplitude = min(sway.r * uSwayMap.x, uSwayMap.w);
    float plant = sway.g * uSwayMap.z + uSwayMap.y;
    float lag = sway.b * uSwayLag;
    bend += amplitude * vec2(
        0.55 * sin(uPhase.x + plant - lag) + 0.45 * sin(uPhase.y + 2.1 * plant + 1.0 - 1.6 * lag),
        0.18 * sin(uPhase.x + plant + 1.3 - lag));
`],
    ['gust', `
    // Wind over grass: three waves of unrelated length travel across it, and where one passes the blades shiver.
    float meadow = box(p, uGustBox, uGustFeather);
    float gustAt = p.x * uGust.x + p.y * uGust.y;
    float gust = 0.50 * sin(TAU * (gustAt - uGustPhase.x))
               + 0.30 * sin(TAU * (2.7 * gustAt - uGustPhase.y) + 1.7)
               + 0.20 * sin(TAU * (0.53 * gustAt - uGustPhase.z) + 0.6);
    bend.x += uGust.z * meadow * (0.6 * gust + 0.4 * (0.5 + 0.5 * gust) * sin(TAU * (9.0 * gustAt - uGustPhase.w) + 0.35 * p.y));
`],
];

/** Runs on the colour read from the artwork, in this order; each adds to the brightness gain. */
const SHADE: Array<[BackdropBlock, string]> = [
    ['arena', `
    vec3 arenaMask = texture2D(uArenaMask, uv).rgb;
    float roomPhase = floor(p.x / 180.0) * 0.73;
    float lampPulse = 0.67 * sin(uArenaPhase.z + roomPhase) + 0.33 * sin(uArenaPhase.w - roomPhase * 0.4);
    gain += arenaMask.r * uArenaControl.y * lampPulse * uArenaControl.z;
    gain += arenaMask.g * uArenaControl.y * sin(uArenaPhase.w + roomPhase) * uArenaControl.z;
    float theta = atan(p.x - uArenaOrigin.x, p.y - uArenaOrigin.y);
    float beam = shaft(theta, -0.49 + .031*sin(uArenaPhase.x), .024)
               + shaft(theta, -0.23 + .036*sin(uArenaPhase.y + 1.4), .032)
               + shaft(theta,  .04 + .028*sin(uArenaPhase.x + 2.2), .046)
               + shaft(theta,  .25 + .033*sin(uArenaPhase.y + 4.1), .026)
               + shaft(theta,  .49 + .023*sin(uArenaPhase.x + 4.9), .034);
    float lightArea = smoothstep(25.0, 100.0, p.y) * (1.0-smoothstep(220.0, 390.0, p.y))
        * exp(-pow((p.x-uArenaOrigin.x)/520.0,4.0));
    float roomShadow = sin(p.x/137.0 + uArenaPhase.x) * cos(p.y/121.0 - uArenaPhase.y);
    gain += roomShadow * lightArea * uArenaControl.x * .38 * uArenaControl.z;
`],
    ['water', `
    float waterLight = smoothstep(0.35, 0.86, dot(color, vec3(0.2126, 0.7152, 0.0722)));
    gain += surfaceMask.r * uWater.z * ripple + surfaceMask.g * uFlowContrast * falling * (0.25 + 0.75 * waterLight);
    gain += surfaceMask.b * (0.18 * flame + 0.12 * sin(TAU * uWaterPhase.w + p.x / 13.0));
`],
    ['sky', `
    // Clouds: lifted off the painted sky by colour, slid sideways and laid back behind whatever stands in front.
    float skyArea = box(p, uSkyBox, uSkyFeather);
    // Below the sky nothing is read or computed at all.
    if (skyArea > 0.0) {
        vec3 clear = texture2D(iChannel3, vec2(uv.x, min(uv.y, 0.997) * 0.5)).rgb;
        vec2 skyHere = skyKey(color, clear);
        vec2 from = vec2(mod(p.x - uSky.x, uArt.x) / uArt.x, uv.y);
        vec3 clearThere = texture2D(iChannel3, vec2(from.x, min(from.y, 0.997) * 0.5)).rgb;
        vec2 skyThere = skyKey(texture2D(iChannel0, from).rgb, clearThere);
        // A cloud that was half hidden behind a tree fades out there instead of ending in the tree's outline.
        float arriving = skyThere.x * skyThere.y * texture2D(iChannel3, vec2(from.x, 0.5 + max(from.y, 0.003) * 0.5)).r;
        skyArea *= skyHere.x;
        // Take away the cloud painted here, add the one that has drifted in.
        color += skyArea * (arriving - skyHere.y) * (uSkyCloud - clear);
    }
`],
    ['dapple', `
    // Slow patches of light and shadow; two rotating pairs of noise fields never line up twice.
    vec3 fine = (texture2D(iChannel2, uv).rgb - 0.5) * NOISE_RANGE;
    vec3 broad = (texture2D(iChannel2, uv * 0.58 + vec2(0.37, 0.39)).rgb - 0.5) * NOISE_RANGE;
    float dapple = 0.80 * (cos(uPhase.z) * broad.r + sin(uPhase.z) * broad.g)
                 + 0.45 * (cos(uPhase.w) * fine.r + sin(uPhase.w) * fine.g);
    float lit = 1.0;
`],
    ['dappleRegion', `
    lit *= box(p, uDappleBox, uDappleFeather);
`],
    ['dappleTone', `
    // Light falls on leaves and ground, not on the open sky behind them.
    lit *= smoothstep(uDappleToneEdge.x, uDappleToneEdge.y, dot(color, uDappleTone));
`],
    ['dapple', `
    gain += uDapple * lit * dapple;
`],
    ['gust', `
    gain += uGust.w * meadow * gust;
`],
    ['glows', `
    // A painted light can only be breathed: dimmed and brightened around what the artist drew.
    gain += uGlowGain.x * exp(-glowShape(p, uGlow0)) + uGlowGain.y * exp(-glowShape(p, uGlow1));
`],
];

/** Runs after the gain has been applied: light that is added on top. */
const LIGHT: Array<[BackdropBlock, string]> = [
    ['arena', `
    color += (1.0-color) * vec3(1.0,.76,.35) * beam * lightArea * uArenaControl.x * uArenaControl.z;
    color += vec3(.12,.046,.006) * arenaMask.r * (.5+.5*lampPulse) * uArenaControl.z;
    vec3 spectrum = .5 + .5*cos(vec3(0.0,2.1,4.2) + p.x/85.0 + uArenaPhase.x);
    color += spectrum * lightArea * .028 * uArenaControl.w * uArenaControl.z;
    color = mix(color, uArenaImpactColor, clamp(arenaMask.r * uArenaLampImpact, 0.0, 1.0));
    float hover = exp(-dot(p-uArenaPointer.xy,p-uArenaPointer.xy)/max(1.0,uArenaPointer.z*uArenaPointer.z)) * uArenaPointer.w;
    float impact = uArenaImpact.w * (.72 + .28*exp(-dot(p-uArenaImpact.xy,p-uArenaImpact.xy)/max(1.0,uArenaImpact.z*uArenaImpact.z)));
    vec3 floorTint = mix(vec3(.12,.91,1.0),uArenaImpactColor,clamp(impact*1.6,0.0,1.0));
    float floorLight = max(uArenaFloor.x+hover,impact);
    color = mix(color,floorTint,clamp(arenaMask.b*floorLight,0.0,.98));
`],
    ['water', `
    float glint = pow(max(0.0, ripple), 8.0) * surfaceMask.r * perspective;
    color += vec3(0.09, 0.15, 0.17) * glint;
    color += vec3(0.10, 0.025, 0.0) * surfaceMask.b * max(0.0, flame);
`],
    ['glows', `
    color += glow(p, uGlow0, uGlow0Color) + glow(p, uGlow1, uGlow1Color);
`],
];

/** Tints what each mask covers: red where the picture bends, blue where wind runs, yellow where light plays. */
const DEBUG: Array<[BackdropBlock, string]> = [
    ['arena', `
    color = mix(color, vec3(1.0,.1,.0), .7*arenaMask.r);
    color = mix(color, vec3(.6,.0,1.0), .7*arenaMask.g);
    color = mix(color, vec3(.0,1.0,1.0), .7*arenaMask.b);
`],
    ['water', `
    color = mix(color, vec3(0.05, 0.5, 1.0), 0.4 * surfaceMask.r);
    color = mix(color, vec3(0.1, 1.0, 0.8), 0.55 * surfaceMask.g);
    color = mix(color, vec3(1.0, 0.2, 0.0), 0.5 * surfaceMask.b);
`],
    ['sky', `
    color = mix(color, vec3(1.0, 0.2, 0.9), 0.45 * skyArea);
`],
    ['sway', `
    color = mix(color, vec3(1.0, 0.15, 0.1), 0.7 * clamp(sway.r * uSwayMap.x / 2.5, 0.0, 1.0));
`],
    ['gust', `
    color = mix(color, vec3(0.1, 0.4, 1.0), 0.5 * meadow);
`],
    ['dapple', `
    color = mix(color, vec3(1.0, 0.9, 0.1), 0.35 * lit);
`],
];

export function backdropFragment(blocks: BackdropBlock[]): string {
    const has = (block: BackdropBlock) => blocks.includes(block);
    const pick = (parts: Array<[BackdropBlock, string]>) => parts.filter(([block]) => has(block)).map(([, source]) => source).join('');
    const declared = (Object.keys(DECLARE) as BackdropBlock[]).filter(has).map(block => DECLARE[block]).join('');
    return `${HEADER}${declared}
void main() {
    // Top-left origin, in artwork pixels, whatever size the quad is drawn at.
    vec2 p = vec2(fragCoord.x, resolution.y - fragCoord.y) * uArt / resolution;
    vec2 uv = p / uArt;
    vec2 bend = vec2(0.0);
${pick(BEND)}
    vec3 color = texture2D(iChannel0, (p - bend) / uArt).rgb;
    float gain = 1.0;
${pick(SHADE)}
    color *= gain;
${pick(LIGHT)}${has('debug') ? pick(DEBUG) : ''}
    gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
`;
}

export type BackdropUniform = { type: string; value: unknown };
const vec2 = (x = 0, y = 0): BackdropUniform => ({ type: '2f', value: { x, y } });
const vec3 = (x = 0, y = 0, z = 0): BackdropUniform => ({ type: '3f', value: { x, y, z } });
const vec4 = (x = 0, y = 0, z = 0, w = 0): BackdropUniform => ({ type: '4f', value: { x, y, z, w } });
const float = (value = 0): BackdropUniform => ({ type: '1f', value });
const region = ([x0, y0, x1, y1]: BackdropRegion) => vec4(x0, y0, x1, y1);
/** A zero feather would make both smoothstep edges equal, which GLSL leaves undefined. */
const feather = (value: number) => float(Math.max(value, 0.5));

/**
 * Every uniform the given blocks declare, with the values a profile fixes for good.
 * Phases and glow colours start at rest and are animated each frame.
 */
export function backdropUniforms(profile: BackdropProfile, blocks: BackdropBlock[]): Record<string, BackdropUniform> {
    const { sway, dapple, gust } = profile, glows = profile.glows ?? [];
    const uniforms: Record<string, BackdropUniform> = { uArt: vec2(profile.art.width, profile.art.height), uPhase: vec4() };
    for (const block of blocks) {
        if (block === 'arena') {
            const arena = profile.arena!;
            uniforms.uArenaMask = { type: 'sampler2D', value: null };
            uniforms.uArenaOrigin = vec2(...arena.origin);
            uniforms.uArenaControl = vec4(arena.strength, arena.pulse, 1, arena.prism ?? 0);
            uniforms.uArenaPhase = vec4();
            uniforms.uArenaFloor = vec4();
            uniforms.uArenaPointer = vec4(0,0,95,0);
            uniforms.uArenaImpact = vec4(640,500,240,0);
            uniforms.uArenaImpactColor = vec3(1,.42,.035);
            uniforms.uArenaLampImpact = float();
        } else if (block === 'water') {
            const water = profile.water!;
            uniforms.uSurfaceMask = { type: 'sampler2D', value: null };
            uniforms.uWater = vec4(water.horizon, water.bend, water.contrast, water.flowBend);
            uniforms.uFlowContrast = float(water.flowContrast);
            uniforms.uWaterPhase = vec4();
        } else if (block === 'sway') {
            uniforms.uSwayMap = vec4(SWAY_MAP.maxAmplitude * sway!.gain, SWAY_MAP.phaseMin, SWAY_MAP.phaseRange, sway!.limit);
            uniforms.uSwayLag = float(SWAY_MAP.maxLag);
        } else if (block === 'sky') {
            uniforms.uSkyBox = region(profile.sky!.region);
            uniforms.uSkyFeather = feather(profile.sky!.region[4]);
            uniforms.uSkyCloud = vec3(...profile.sky!.cloud.map(value => value / 255));
            uniforms.uSky = vec3(0, profile.sky!.tolerance[0], profile.sky!.tolerance[1]);
        } else if (block === 'dapple') {
            uniforms.uDapple = float(dapple!.strength);
        } else if (block === 'dappleRegion') {
            uniforms.uDappleBox = region(dapple!.region!);
            uniforms.uDappleFeather = feather(dapple!.region![4]);
        } else if (block === 'dappleTone') {
            const [red, green, blue, from, to] = dapple!.tone!;
            uniforms.uDappleTone = vec3(red, green, blue);
            uniforms.uDappleToneEdge = vec2(from, to);
        } else if (block === 'glows') {
            // A missing second glow sits at the origin with no colour and no gain.
            const shape = (index: number) => glows[index] ? vec4(glows[index].x, glows[index].y, glows[index].radiusX, glows[index].radiusY) : vec4(0, 0, 1, 1);
            uniforms.uGlow0 = shape(0); uniforms.uGlow0Color = vec4();
            uniforms.uGlow1 = shape(1); uniforms.uGlow1Color = vec4();
            uniforms.uGlowGain = vec2();
        } else if (block === 'gust') {
            uniforms.uGust = vec4(gust!.direction / gust!.wavelength, gust!.skew / gust!.wavelength, gust!.bend, gust!.strength);
            uniforms.uGustPhase = vec4();
            uniforms.uGustBox = region(gust!.region);
            uniforms.uGustFeather = feather(gust!.region[4]);
        }
    }
    return uniforms;
}
