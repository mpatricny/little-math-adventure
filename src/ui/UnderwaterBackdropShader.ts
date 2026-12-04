/**
 * Fragment shader of the living underwater backdrop (WebGL 1 / GLSL ES 1.00).
 *
 * It repaints the background artwork every frame: plants sway by bending the texture lookup,
 * light patches and god rays drift over it, and caustics shimmer on the lit floor.
 * Everything is driven by wrapped phases from JavaScript, so precision never degrades with play time.
 *
 * iChannel0 artwork · iChannel1 sway map · iChannel2 soft noise · iChannel3 ray noise
 * (encodings: see UnderwaterBackdropModel).
 */
export const LIVING_BACKDROP_FRAGMENT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 resolution;
uniform sampler2D iChannel0;
uniform sampler2D iChannel1;
uniform sampler2D iChannel2;
uniform sampler2D iChannel3;
uniform sampler2D uRegions;
uniform sampler2D uSunPlate;
uniform vec4 uSunPlateBox;  // clean plate's editor bounds in artwork coordinates
uniform vec4 uSunStyle;     // strength, lateral drift in px, unused, unused
uniform vec4 uSunPhase;     // four independently wrapped periods
uniform vec4 uSunBeams[6];  // surface x, slope dx/dy, half-width, visible depth

uniform vec2 uArt;          // artwork size in profile pixels
uniform vec4 uSwayMap;      // max amplitude, phase min, phase range, displacement limit
uniform vec4 uStrength;     // sway gain, rays, dapple, caustics
uniform vec4 uLight;        // origin.xy, angular spread, fade with depth
uniform vec3 uLightColor;
uniform vec4 uGap;          // top x, bottom x, bottom y, strength
uniform vec2 uGapWidth;     // half width at the top and at the bottom
uniform vec4 uFloor;        // horizon y, caustics start y, caustics full y, centre x
uniform vec3 uFloorShape;   // perspective depth, cell size, vertical stretch
uniform vec4 uGlow0;        // x, y, radius x, radius y
uniform vec4 uGlow0Color;   // rgb premultiplied by its pulse, a = bright core weight
uniform vec4 uGlow1;
uniform vec4 uGlow1Color;
uniform vec4 uPhase;        // sway slow, sway fast, rays A, rays B
uniform vec4 uPhase2;       // dapple A, dapple B, gap fall (0..1), unused
uniform vec4 uAtmosphere;   // ray angle, authored region mask enabled, surface strength, surface depth
uniform vec2 uFloorEnd;     // start/end of the foreground fade
uniform vec4 uFlow0Shape;
uniform vec4 uFlow0;
uniform vec4 uFlow0Motion;  // displacement px, light/shadow contrast, wrapped phase, unused
uniform vec4 uFlow1Shape;
uniform vec4 uFlow1;
uniform vec4 uFlow1Motion;
uniform vec4 uFlow2Shape;
uniform vec4 uFlow2;
uniform vec4 uFlow2Motion;
uniform float uDappleOutside; // light also moves across rigid architecture without bending it
uniform float uCaustic[5];  // per-iteration caustic times

varying vec2 fragCoord;

const float TAU = 6.28318530718;
const float NOISE_RANGE = 6.0;

float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

// Surface refraction steers each shaft independently. Only light moves; no scene pixels warp.
float sunlight(vec2 p) {
    float light = 0.0;
    for (int i = 0; i < 6; i++) {
        vec4 beam = uSunBeams[i];
        float seed = float(i) * 1.27;
        float drift = uSunStyle.y * (0.65 * sin(uSunPhase.x + seed * 0.45)
                                  + 0.35 * sin(uSunPhase.y + seed));
        float slope = beam.y + 0.045 * sin(uSunPhase.y + seed * 0.6);
        float center = beam.x + drift + p.y * slope;
        float width = max(beam.z, 1.0) * (1.0 + p.y * 0.0012)
                    * (1.0 + 0.24 * sin(uSunPhase.z + seed));
        float distance = (p.x - center) / width;
        float core = exp(-distance * distance * distance * distance);
        float halo = exp(-distance * distance * 0.4);
        float pulse = 0.68 + 0.22 * sin(uSunPhase.w + seed) + 0.10 * sin(uSunPhase.z - seed);
        float depth = 1.0 - smoothstep(beam.w * 0.42, max(beam.w, 1.0), p.y);
        light += (0.72 * core + 0.28 * halo) * depth * pulse * step(1.0, beam.w);
    }
    return 1.0 - exp(-light * uSunStyle.x);
}

vec3 glow(vec2 p, vec4 shape, vec4 tint) {
    vec2 d = (p - shape.xy) / shape.zw;
    float q = dot(d, d);
    return tint.rgb * (exp(-q) + tint.a * exp(-10.8 * q));
}

// Three travelling bands make the painted water advect downhill, instead of just pulsing.
// Spatial frequencies differ; integer phase harmonics keep wrapping continuous.
vec3 stream(vec2 p, vec4 shape, vec4 flow, vec4 motion, float mask) {
    vec2 local = (p - shape.xy) / max(shape.zw, vec2(1.0));
    float inside = step(0.0, local.x) * step(local.x, 1.0) * step(0.0, local.y) * step(local.y, 1.0);
    float along = dot(p - shape.xy, flow.xy) / max(flow.z, 1.0);
    float across = dot(p - shape.xy, vec2(-flow.y, flow.x));
    float wave = 0.60 * sin(TAU * (along - motion.z) + 0.28 * sin(across * 0.35))
               + 0.27 * sin(TAU * (along * 1.8 - 2.0 * motion.z) + across * 0.17)
               + 0.13 * sin(TAU * (along * 3.1 - 3.0 * motion.z) - across * 0.21);
    float amount = mask * inside * flow.w;
    return vec3(flow.xy * wave * amount * motion.x, wave * amount * motion.y);
}

// Classic iterated water-caustic pattern, laid onto the floor plane in perspective.
// The usual 1/length(p / (sin/k)) is expanded so no term divides by a sine that may be zero.
float caustics(vec2 p) {
    float depth = uFloorShape.x / max(p.y - uFloor.x, 1.0);
    vec2 uv = vec2((p.x - uFloor.w) * depth / uFloorShape.y, uFloorShape.z * depth);
    vec2 q = mod(uv * TAU, TAU) - 250.0;
    vec2 i = q;
    float c = 1.0;
    for (int n = 0; n < 5; n++) {
        float t = uCaustic[n];
        i = q + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
        float sa = sin(i.x + t);
        float cb = cos(i.y + t);
        c += abs(sa * cb) / (0.005 * sqrt(q.x * q.x * cb * cb + q.y * q.y * sa * sa) + 0.000001);
    }
    c = 1.17 - pow(c / 5.0, 1.4);
    float c2 = c * c;
    return min(c2 * c2 * c2, 1.6);
}

void main() {
    // Top-left origin, in artwork pixels, whatever size the quad is drawn at.
    vec2 p = vec2(fragCoord.x, resolution.y - fragCoord.y) * uArt / resolution;
    vec2 uv = p / uArt;
    vec3 regions = texture2D(uRegions, uv).rgb;

    // Plants: bend the lookup. Roots stay put, tips lag behind like a wave running up the stem.
    vec3 sway = texture2D(iChannel1, uv).rgb;
    float amplitude = min(sway.r * uSwayMap.x * uStrength.x, uSwayMap.w);
    float plant = sway.g * uSwayMap.z + uSwayMap.y;
    float lag = sway.b * 1.4;
    vec2 bend = amplitude * vec2(
        0.55 * sin(uPhase.x + plant - lag) + 0.45 * sin(uPhase.y + 2.1 * plant + 1.0 - 1.6 * lag),
        0.18 * sin(uPhase.x + plant + 1.3 - lag));
    vec3 current = stream(p, uFlow0Shape, uFlow0, uFlow0Motion, regions.b)
                 + stream(p, uFlow1Shape, uFlow1, uFlow1Motion, regions.b)
                 + stream(p, uFlow2Shape, uFlow2, uFlow2Motion, regions.b);
    float surface = (1.0 - smoothstep(0.0, max(uAtmosphere.w, 1.0), p.y)) * regions.r * uAtmosphere.z;
    bend.x += surface * sin(p.x / 34.0 + uPhase2.x);
    vec2 samplePoint = p - bend - current.xy;
    vec3 color = texture2D(iChannel0, clamp(samplePoint / uArt, vec2(0.0), vec2(1.0))).rgb;
    vec4 sunPlate = vec4(0.0);
    if (uSunStyle.x > 0.0) {
        vec2 plateUv = (samplePoint - uSunPlateBox.xy) / uSunPlateBox.zw;
        sunPlate = texture2D(uSunPlate, clamp(plateUv, vec2(0.0), vec2(1.0)));
        // Phaser uploads RGBA textures premultiplied. This removes the old painted stripes.
        color = color * (1.0 - sunPlate.a) + sunPlate.rgb;
    }
    float light = luma(color);

    // Slow patches of light and shadow; two rotating pairs of noise fields never line up twice.
    vec3 fine = (texture2D(iChannel2, uv).rgb - 0.5) * NOISE_RANGE;
    vec3 broad = (texture2D(iChannel2, uv * 0.58 + vec2(0.37, 0.39)).rgb - 0.5) * NOISE_RANGE;
    float dapple = 0.80 * (cos(uPhase2.x) * broad.r + sin(uPhase2.x) * broad.g)
                 + 0.45 * (cos(uPhase2.y) * fine.r + sin(uPhase2.y) * fine.g);
    float cx = (p.x - 0.5 * uArt.x) / (0.484 * uArt.x);
    float weight = (0.55 + 0.45 * exp(-cx * cx)) * (0.75 + 0.5 * smoothstep(0.528 * uArt.y, 0.833 * uArt.y, p.y));
    float dappleMask = mix(uDappleOutside, 1.0, max(regions.r, regions.g));
    float gain = 1.0 + uStrength.z * weight * dapple * mix(1.0, dappleMask, uAtmosphere.y)
               + current.z + surface * 0.03 * sin(p.x / 22.0 + uPhase2.y);

    // Light pouring down the fissure: brightness waves travelling downwards.
    float along = p.y / uGap.z;
    float gd = (p.x - mix(uGap.x, uGap.y, along)) / max(mix(uGapWidth.x, uGapWidth.y, along), 7.0);
    float gap = exp(-gd * gd) * (1.0 - smoothstep(0.96 * uGap.z, 1.077 * uGap.z, p.y)) * smoothstep(0.22, 0.55, light);
    float fall = 0.50 * sin(TAU * (p.y / 95.0 - 2.0 * uPhase2.z) + 1.0)
               + 0.30 * sin(TAU * (p.y / 47.0 - 3.0 * uPhase2.z) + 2.2 + p.x / 9.0)
               + 0.20 * sin(TAU * (p.y / 160.0 - uPhase2.z) + 0.5);
    gain += uGap.w * gap * fall;
    color *= gain;

    // Caustics only where the floor is lit; shadows keep their calm.
    if (p.y > uFloor.y) {
        float mask = smoothstep(uFloor.y, uFloor.z, p.y) * (0.25 + 0.75 * smoothstep(0.10, 0.45, light));
        mask *= regions.g * (1.0 - smoothstep(uFloorEnd.x, uFloorEnd.y, p.y));
        color *= 1.0 + uStrength.w * mask * (caustics(p) - 0.27);
    }

    // God rays: noise over the angle from the light, screened onto the scene.
    vec2 fromLight = p - uLight.xy;
    float theta = atan(fromLight.x, fromLight.y) - uAtmosphere.x;
    float tu = clamp(theta / 2.5 + 0.5, 0.0, 1.0);
    vec3 ra = (texture2D(iChannel3, vec2(tu, 0.25)).rgb - 0.5) * NOISE_RANGE;
    vec3 rb = (texture2D(iChannel3, vec2(tu, 0.75)).rgb - 0.5) * NOISE_RANGE;
    float shafts = 0.80 * ra.r + 0.75 * (cos(uPhase.z) * ra.g + sin(uPhase.z) * ra.b)
                 + 0.35 * (cos(uPhase.w) * rb.r + sin(uPhase.w) * rb.g);
    float rays = pow(smoothstep(0.15, 1.9, shafts), 1.3);
    float ta = theta / uLight.z;
    float broken = broad.b + 0.6 * dapple;
    rays *= regions.r * exp(-ta * ta) * (1.0 - uLight.w * smoothstep(0.0, 1.0, uv.y)) * (0.78 + 0.22 * broken / (1.0 + abs(broken)));
    color = 1.0 - (1.0 - clamp(color, 0.0, 1.0)) * (1.0 - uStrength.y * rays * uLightColor);

    if (uSunStyle.x > 0.0) {
        float shafts = sunlight(p) * sunPlate.a * regions.r;
        color = mix(color, vec3(0.82, 0.95, 1.0), shafts);
    }

    color += glow(p, uGlow0, uGlow0Color) + glow(p, uGlow1, uGlow1Color);
    gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
`;
