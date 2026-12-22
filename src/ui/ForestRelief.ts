import Phaser from 'phaser';

let serial = 0;

/**
 * Local point light on a registered normal / height pass. Small canvases only:
 * the same light field runs on Canvas tablets and WebGL, without a post-FX pipeline.
 * X and Y in the packed texture are signed tangent normals, B is relief height.
 */
export class ForestRelief {
    private readonly texture: Phaser.Textures.CanvasTexture;
    private readonly frame: ImageData;
    private readonly color: Uint8ClampedArray;
    private readonly normals: Float32Array;
    private readonly width: number;
    private readonly height: number;
    private previous = -Infinity;

    constructor(image: Phaser.GameObjects.Image, mapKey: string, width: number, private readonly glass = false) {
        const { textures } = image.scene;
        const key = 'woodland-relief-' + ++serial;
        this.width = width;
        this.height = Math.round(width * image.height / image.width);
        this.texture = textures.createCanvas(key, this.width, this.height)!;
        const ctx = this.texture.getContext();
        const sample = (source: Phaser.Textures.Texture) => {
            ctx.clearRect(0, 0, this.width, this.height);
            ctx.drawImage(source.getSourceImage() as HTMLImageElement, 0, 0, this.width, this.height);
            return ctx.getImageData(0, 0, this.width, this.height);
        };
        const map = sample(textures.get(mapKey)).data;
        this.frame = sample(image.texture);
        this.color = new Uint8ClampedArray(this.frame.data);
        this.normals = new Float32Array(this.color.length);
        for (let i = 0; i < map.length; i += 4) {
            const nx = (map[i] - 128) / 128, ny = (128 - map[i + 1]) / 128;
            this.normals[i] = nx;
            this.normals[i + 1] = ny;
            this.normals[i + 2] = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
            this.normals[i + 3] = (map[i + 2] / 255 - .5) * width * .17;
        }
        const displayWidth = image.displayWidth;
        image.setTexture(key).setScale(displayWidth / width);
        this.texture.refresh();
        // Do not retain the CPU copies of a statically lit surface through its disposal listener.
        image.once('destroy', removeSurface.bind(null, textures, key));
    }

    /** Light coordinates are fractions of material width from its center. */
    light(time: number, x: number, y: number, strength: number, cool = false): void {
        if (time - this.previous < 1 / 28) return;
        this.previous = time;
        const w = this.width, h = this.height, px = this.frame.data, c = this.color, n = this.normals;
        const lx = (.5 + x) * w, ly = h * .5 + y * w, z = w * .32;
        for (let j = 0, i = 0; j < h; j++) {
            const dy = ly - j;
            for (let k = 0; k < w; k++, i += 4) {
                if (!c[i + 3]) continue;
                const dx = lx - k, dz = z - n[i + 3];
                const r2 = dx * dx + dy * dy + dz * dz;
                const inv = 1 / Math.sqrt(r2);
                const nl = (dx * n[i] + dy * n[i + 1] + dz * n[i + 2]) * inv;
                // Blinn half-vector, V=(0,0,1). Approximate gloss with repeated squares.
                let shine = Math.max(0, nl + n[i + 2]);
                shine = Math.min(1, shine * shine / (2 + 2 * dz * inv));
                shine *= shine; shine *= shine; shine *= shine;
                if (this.glass) shine *= shine;
                const energy = strength * z * z / (r2 + .03 * w * w);
                const diffuse = 1 + energy * (.58 * Math.max(0, nl) - .18);
                const specular = (this.glass ? 152 : 96) * shine * energy;
                px[i] = c[i] * diffuse + specular * (cool ? .56 : 1);
                px[i + 1] = c[i + 1] * diffuse + specular * (cool ? 1 : .79);
                px[i + 2] = c[i + 2] * diffuse + specular * (cool ? 1 : .36);
            }
        }
        this.texture.getContext().putImageData(this.frame, 0, 0);
        this.texture.refresh();
    }
}

function removeSurface(textures: Phaser.Textures.TextureManager, key: string): void {
    textures.remove(key);
}
