/**
 * UiTemplateLoader - Loads UI element templates from JSON
 * Decoupled from effect application for isolation
 */
import { fetchJson } from '../utils/fetchJson';

export interface LayerVisualConfig {
  scale?: { x: number; y: number };
  brightness?: number;
  opacity?: number;
  offset?: { x: number; y: number };
  shadow?: { color: string; blur: number; offsetX: number; offsetY: number; opacity: number };
  glow?: { color: string; blur: number; intensity: number };
  tint?: { color: string; amount: number };
}

export interface LayerStateConfig {
  normal?: LayerVisualConfig;
  hover?: LayerVisualConfig;
  pressed?: LayerVisualConfig;
}

export interface TemplateEffectConfig {
  defaults: LayerStateConfig;
  animation?: {
    toHover: { duration: number; easing: string };
    toPressed: { duration: number; easing: string };
    toNormal: { duration: number; easing: string };
  };
}

export interface UiElementLayer {
  id: string;
  name: string;
  order: number;
  sourceType: 'image' | 'color' | 'nineSlice';
  imageAssetId?: string;
  imagePath?: string;
  nineSliceConfigId?: string;  // Reference to nine-slice config in nine-slices.json
  bounds: { x: number; y: number; w: number; h: number };
  states?: LayerStateConfig;
  opacity?: number;
  visible?: boolean;
  flipX?: boolean;
  flipY?: boolean;
  rotation?: number;  // Rotation in degrees
}

export interface TextStyleConfig {
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  shadowBlur?: number;
}

export interface TextAreaConfig {
  id: string;
  name: string;
  bounds: { x: number; y: number; w: number; h: number };
  fontFamily: string;
  fontSize: number;
  textAlign: 'left' | 'center' | 'right';
  verticalAlign: 'top' | 'middle' | 'bottom';
  fitMode: 'shrinkToFit' | 'wrap' | 'truncate' | 'overflow';
  defaultText: string;
  textStyle: TextStyleConfig;
  parentLayerId?: string;  // Optional: layer whose effects this text inherits
}

export interface UiElementTemplate {
  id: string;
  name: string;
  size: { x: number; y: number; w: number; h: number };
  layers: UiElementLayer[];
  textAreas?: TextAreaConfig[];
  effects?: TemplateEffectConfig;
}

export class UiTemplateLoader {
  private templates: Map<string, UiElementTemplate> = new Map();
  private loaded = false;
  private pending?: Promise<void>;

  constructor(
    private readonly url = '/assets/data/ui-element-templates.json',
    private readonly timeoutMs = 10_000,
    private readonly retryDelayMs = 300,
  ) {}

  load(): Promise<void> {
    return this.loaded ? Promise.resolve() : this.request();
  }

  private request(): Promise<void> {
    // A restart or overlapping caller must not create parallel download loops.
    return this.pending ??= this.read().finally(() => { this.pending = undefined; });
  }

  private async read(): Promise<void> {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await fetchJson<unknown>(this.url, { cache: 'no-cache' }, this.timeoutMs);
        if (!response.ok) throw new Error(`UI templates: HTTP ${response.status}`);
        const templates = validateTemplates(response.data);
        // Keep a previous good set intact until its replacement is complete.
        this.templates = new Map(templates.map(template => [template.id, template]));
        this.loaded = true;
        return;
      } catch (error) {
        if (attempt === 1) throw error;
        await new Promise(resolve => setTimeout(resolve, this.retryDelayMs));
      }
    }
  }

  get(id: string): UiElementTemplate | undefined {
    return this.templates.get(id);
  }

  has(id: string): boolean {
    return this.templates.has(id);
  }

  isLoaded(): boolean {
    return this.loaded;
  }

  /**
   * Reload templates from disk (useful for hot-reload during development)
   * Replaces the cache only after a complete, valid download.
   */
  async reload(): Promise<void> {
    await this.request();
  }
}

function validateTemplates(data: unknown): UiElementTemplate[] {
  const validBounds = (value: any): boolean => value
    && ['x', 'y', 'w', 'h'].every(key => Number.isFinite(value[key]))
    && value.w > 0 && value.h > 0;
  const templates = (data as { templates?: unknown } | null)?.templates;
  if (!Array.isArray(templates) || !templates.length) throw new Error('Empty UI template catalog');
  const ids = new Set<string>();
  for (const template of templates) {
    if (typeof template?.id !== 'string' || !template.id || ids.has(template.id)
      || !validBounds(template.size) || !Array.isArray(template.layers)
      || !template.layers.every((layer: any) => typeof layer?.id === 'string'
        && ['image', 'color', 'nineSlice'].includes(layer.sourceType) && validBounds(layer.bounds))
      || (template.textAreas !== undefined && (!Array.isArray(template.textAreas)
        || !template.textAreas.every((area: any) => typeof area?.id === 'string'
          && validBounds(area.bounds) && typeof area.defaultText === 'string')))) {
      throw new Error('Invalid UI template catalog');
    }
    ids.add(template.id);
  }
  return templates;
}

// Singleton instance
export const uiTemplateLoader = new UiTemplateLoader();
