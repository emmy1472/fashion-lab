/**
 * Procedural fabric material engine.
 *
 * Each fabric gets seamless, physically scaled maps generated from a model of its construction:
 *   - jersey / interlock / terry face: columns of V-shaped knit loops (~1.2 mm wales)
 *   - denim: 3/1 right-hand twill, indigo warp over undyed weft
 *   - worsted wool: 2/2 twill with fibre fuzz
 *   - linen: plain weave with slubs (thick-thin yarn)
 *   - silk / satin: long warp floats (plus anisotropic highlights on the material)
 *   - chiffon: open plain weave of twisted yarn
 *   - leather: pebbled grain;  velvet: dense pile
 * Maps: colour (with dye / heather variation and loop occlusion), tangent-space normal (from the
 * yarn height in millimetres, so bump strength is physical), and roughness. Every period in a
 * tile is an integer number of cells, so tiles join without seams.
 */

import * as THREE from 'three';
import type { FabricMaterial } from './types';

type Construction = 'jersey' | 'terry' | 'interlock' | 'denim' | 'wool-twill' | 'linen' | 'satin' | 'chiffon' | 'leather' | 'velvet' | 'plain';

export function constructionOf(f: FabricMaterial): Construction {
  const s = `${f.id} ${f.name}`.toLowerCase();
  if (s.includes('terry')) return 'terry';
  if (s.includes('interlock') || f.category === 'polyester') return 'interlock';
  if (s.includes('jersey') || (f.category === 'cotton' && !s.includes('velvet'))) return 'jersey';
  if (f.category === 'denim') return 'denim';
  if (f.category === 'wool') return 'wool-twill';
  if (f.category === 'linen') return 'linen';
  if (f.category === 'chiffon' || s.includes('chiffon')) return 'chiffon';
  if (f.category === 'silk' || f.category === 'satin') return 'satin';
  if (f.category === 'leather') return 'leather';
  if (f.category === 'velvet' || s.includes('velvet')) return 'velvet';
  return 'plain';
}

/** Physical size of one texture tile (mm) per construction. */
const TILE_MM: Record<Construction, number> = {
  jersey: 16,
  terry: 20,
  interlock: 12,
  denim: 20,
  'wool-twill': 16,
  linen: 24,
  satin: 10,
  chiffon: 10,
  leather: 40,
  velvet: 12,
  plain: 16,
};

const SIZE = 256; // ~20 px per knit wale: plenty, and 4x cheaper to generate than 512

// ───────────────────────── periodic noise ─────────────────────────

function hash(x: number, y: number, seed: number) {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Value noise on a lattice of `cells` × `cells` that wraps around the tile. u, v in [0, 1). */
function pnoise(u: number, v: number, cells: number, seed: number) {
  const x = u * cells;
  const y = v * cells;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const w = (i: number) => ((i % cells) + cells) % cells;
  const a = hash(w(x0), w(y0), seed);
  const b = hash(w(x0 + 1), w(y0), seed);
  const c = hash(w(x0), w(y0 + 1), seed);
  const d = hash(w(x0 + 1), w(y0 + 1), seed);
  return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
}

/** Fractal periodic noise, 0..1. */
function fbm(u: number, v: number, cells: number, seed: number, octaves = 3) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += pnoise(u, v, cells << o, seed + o * 17) * amp;
    norm += amp;
    amp *= 0.5;
  }
  return sum / norm;
}

/** Height of a yarn of round cross-section: 1 on the axis, 0 at the edge. */
const yarn = (d: number) => (d >= 1 ? 0 : Math.sqrt(1 - d * d));

// ───────────────────────── constructions ─────────────────────────

interface Sample {
  /** Yarn surface height, millimetres. */
  h: number;
  /** Local colour factor (1 = base colour). For denim: 0 = undyed weft, 1 = indigo warp. */
  dye: number;
  /** Roughness offset. */
  rough: number;
}

/** Knit face: columns (wales) of V-shaped loops; each loop = two slanted yarn legs. */
function knit(u: number, v: number, wales: number, courses: number, yarnMm: number, slant: number, seed: number): Sample {
  const x = u * wales;
  const y = v * courses;
  const col = Math.floor(x);
  const cu = x - col; // 0..1 across the wale
  let best = 0;
  let occl = 1;
  // a loop's legs overlap the course above and below, so test neighbouring rows
  for (let dr = -1; dr <= 1; dr++) {
    const row = Math.floor(y) + dr;
    const cv = y - row; // position within that row's loop (may be outside 0..1)
    const jitter = (hash(((col % wales) + wales) % wales, ((row % courses) + courses) % courses, seed) - 0.5) * 0.06;
    for (const side of [-1, 1]) {
      // leg centre, slanting towards the wale centre at the bottom (the V)
      const cx = 0.5 + side * (0.2 + jitter) - side * slant * (cv - 0.5);
      const dx = (cu - cx) / 0.2;
      const dy = (cv - 0.5) / 0.72;
      const d = Math.hypot(dx, dy);
      const hh = yarn(d);
      if (hh > best) {
        best = hh;
        occl = 0.75 + 0.25 * hh;
      }
    }
  }
  const fibre = fbm(u, v, wales * 4, seed + 5, 2);
  return { h: best * yarnMm * (0.9 + 0.2 * fibre), dye: occl * (0.96 + 0.08 * fibre), rough: (1 - best) * 0.08 };
}

/** Twill: diagonal floats. `up` of `period` ends float over. */
function twill(u: number, v: number, ends: number, picks: number, up: number, period: number, yarnMm: number, seed: number) {
  const x = u * ends;
  const y = v * picks;
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = x - i;
  const fy = y - j;
  const warpUp = ((i - j) % period + period) % period < up; // shifts one end per pick → diagonal
  const slub = fbm(u, v, 8, seed, 2);
  // warp yarn runs vertically (profile across x), weft horizontally (profile across y)
  const warpH = yarn(Math.abs(fx - 0.5) * 2.1) * (warpUp ? 1 : 0.35);
  const weftH = yarn(Math.abs(fy - 0.5) * 2.1) * (warpUp ? 0.35 : 1);
  const h = Math.max(warpH, weftH) * yarnMm * (0.92 + 0.16 * slub);
  // the weft only shows where it actually passes over the warp
  return { h, warpVisible: warpUp || warpH * 0.35 >= weftH * 0.6, slub };
}

function sampleConstruction(c: Construction, u: number, v: number): Sample {
  switch (c) {
    case 'jersey':
      return knit(u, v, 13, 16, 0.32, 0.35, 11);
    case 'interlock':
      return knit(u, v, 12, 14, 0.22, 0.2, 13);
    case 'terry': {
      const k = knit(u, v, 14, 18, 0.4, 0.4, 17);
      const loopFuzz = fbm(u, v, 40, 19, 2);
      return { h: k.h + loopFuzz * 0.05, dye: k.dye * (0.97 + 0.06 * loopFuzz), rough: k.rough + 0.04 };
    }
    case 'denim': {
      const t = twill(u, v, 32, 24, 3, 4, 0.38, 23);
      const ring = fbm(u * 1, v, 6, 29, 3); // ring-spun irregular dye
      const warpDye = 0.78 + 0.32 * ring;
      return { h: t.h, dye: t.warpVisible ? warpDye : 0, rough: t.warpVisible ? 0 : 0.05 };
    }
    case 'wool-twill': {
      const t = twill(u, v, 28, 28, 2, 4, 0.28, 31);
      const fuzz = fbm(u, v, 48, 37, 3);
      return { h: t.h + fuzz * 0.06, dye: 0.92 + 0.1 * fuzz, rough: 0.05 };
    }
    case 'linen': {
      const x = u * 22;
      const y = v * 22;
      const i = Math.floor(x);
      const j = Math.floor(y);
      const over = (i + j) % 2 === 0;
      // slubs: yarn thickness varies along each thread
      const slubW = 0.75 + 0.5 * pnoise((i + 0.5) / 22, v, 6, 41 + (i % 22));
      const slubF = 0.75 + 0.5 * pnoise(u, (j + 0.5) / 22, 6, 43 + (j % 22));
      const warpH = yarn(Math.abs(x - i - 0.5) * 2 / Math.min(1, slubW)) * (over ? 1 : 0.4) * slubW;
      const weftH = yarn(Math.abs(y - j - 0.5) * 2 / Math.min(1, slubF)) * (over ? 0.4 : 1) * slubF;
      const h = Math.max(warpH, weftH) * 0.3;
      return { h, dye: 0.9 + 0.08 * Math.max(slubW, slubF) + 0.04 * (fbm(u, v, 30, 47, 2) - 0.5), rough: 0.03 };
    }
    case 'satin': {
      // long warp floats: smooth ridges along the warp, tiny weft interlacings
      const x = u * 64;
      const fx = x - Math.floor(x);
      const ridge = yarn(Math.abs(fx - 0.5) * 2) * 0.06;
      const tie = (Math.floor(x) * 5 + Math.floor(v * 8)) % 8 === 0 ? 0.02 : 0;
      return { h: ridge + tie, dye: 0.97 + 0.03 * fbm(u, v, 16, 53, 2), rough: 0 };
    }
    case 'chiffon': {
      const x = u * 40;
      const y = v * 40;
      const fx = x - Math.floor(x);
      const fy = y - Math.floor(y);
      const twist = 0.85 + 0.15 * Math.sin((u * 40 + v * 40) * Math.PI * 2 * 3);
      const h = Math.max(yarn(Math.abs(fx - 0.5) * 3.2), yarn(Math.abs(fy - 0.5) * 3.2)) * 0.12 * twist;
      return { h, dye: 0.9 + 0.1 * (h / 0.12), rough: 0 };
    }
    case 'leather': {
      // pebbled grain: cellular bumps with fine creases between
      const cells = 18;
      const x = u * cells;
      const y = v * cells;
      let f1 = 9;
      let f2 = 9;
      for (let a = -1; a <= 1; a++) {
        for (let b = -1; b <= 1; b++) {
          const ci = Math.floor(x) + a;
          const cj = Math.floor(y) + b;
          const wi = ((ci % cells) + cells) % cells;
          const wj = ((cj % cells) + cells) % cells;
          const px = ci + hash(wi, wj, 61);
          const py = cj + hash(wi, wj, 67);
          const d = Math.hypot(x - px, y - py);
          if (d < f1) {
            f2 = f1;
            f1 = d;
          } else if (d < f2) f2 = d;
        }
      }
      const crease = Math.min(1, (f2 - f1) * 4);
      const h = crease * 0.05 + fbm(u, v, 24, 71, 3) * 0.02;
      return { h, dye: 0.9 + 0.1 * crease, rough: (1 - crease) * 0.12 };
    }
    case 'velvet': {
      const pile = fbm(u, v, 64, 73, 3);
      return { h: pile * 0.08, dye: 0.85 + 0.15 * pile, rough: 0 };
    }
    default: {
      const t = twill(u, v, 24, 24, 1, 2, 0.25, 79);
      return { h: t.h, dye: 0.95 + 0.05 * t.slub, rough: 0.03 };
    }
  }
}

// ───────────────────────── maps ─────────────────────────

export interface FabricMaps {
  map: THREE.DataTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  tileMm: number;
  construction: Construction;
}

/** Raw map data (exported for tests and offline previews). */
export function generateFabricMapData(fabric: FabricMaterial, size = SIZE) {
  const c = constructionOf(fabric);
  const tileMm = TILE_MM[c] * (fabric.textureScale || 1);
  const base = new THREE.Color(fabric.baseColor); // linear
  const weft = new THREE.Color(0xe9e4d8); // undyed cotton (denim weft)
  const height = new Float32Array(size * size);
  const dye = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const s = sampleConstruction(c, x / size, y / size);
      height[y * size + x] = s.h;
      dye[y * size + x] = s.dye;
      rough[y * size + x] = s.rough;
    }
  }
  const color = new Uint8Array(size * size * 4);
  const normal = new Uint8Array(size * size * 4);
  const roughness = new Uint8Array(size * size * 4);
  const texelMm = tileMm / size;
  const tmp = new THREE.Color();
  const toSRGB = (l: number) => Math.round(255 * Math.min(1, Math.max(0, l <= 0.0031308 ? l * 12.92 : 1.055 * Math.pow(l, 1 / 2.4) - 0.055)));
  for (let y = 0; y < size; y++) {
    const yp = ((y - 1 + size) % size) * size;
    const yn = ((y + 1) % size) * size;
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const o = i * 4;
      // colour: the base colour shaded by loop occlusion / dye variation (denim mixes in the weft)
      if (c === 'denim') tmp.copy(weft).lerp(base, Math.min(1, dye[i])).multiplyScalar(dye[i] > 0 ? 1 : 0.92);
      else tmp.copy(base).multiplyScalar(dye[i]);
      color[o] = toSRGB(tmp.r);
      color[o + 1] = toSRGB(tmp.g);
      color[o + 2] = toSRGB(tmp.b);
      color[o + 3] = 255;
      // normal from the height gradient in millimetres (physical slope)
      const xp = (x - 1 + size) % size;
      const xn = (x + 1) % size;
      const dx = (height[y * size + xn] - height[y * size + xp]) / (2 * texelMm);
      const dy = (height[yn + x] - height[yp + x]) / (2 * texelMm);
      const len = Math.hypot(dx, dy, 1);
      normal[o] = Math.round((-dx / len) * 127.5 + 127.5);
      normal[o + 1] = Math.round((dy / len) * 127.5 + 127.5); // texture v runs up the garment
      normal[o + 2] = Math.round((1 / len) * 127.5 + 127.5);
      normal[o + 3] = 255;
      const r = Math.round(255 * Math.min(1, Math.max(0, 0.5 + rough[i])));
      roughness[o] = r; // roughnessMap multiplies material.roughness by the G channel
      roughness[o + 1] = r;
      roughness[o + 2] = r;
      roughness[o + 3] = 255;
    }
  }
  return { size, tileMm, construction: c, color, normal, roughness, height };
}

const cache = new Map<string, FabricMaps>();

function texture(data: Uint8Array, size: number, srgb: boolean) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8; // clamped to the GPU's maximum; stops the knit shimmering at grazing angles
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

export function getFabricMaps(fabric: FabricMaterial): FabricMaps {
  const key = `${constructionOf(fabric)}|${fabric.baseColor}|${fabric.textureScale}`;
  let m = cache.get(key);
  if (!m) {
    const d = generateFabricMapData(fabric);
    m = {
      map: texture(d.color, d.size, true),
      normalMap: texture(d.normal, d.size, false),
      roughnessMap: texture(d.roughness, d.size, false),
      tileMm: d.tileMm,
      construction: d.construction,
    };
    cache.set(key, m);
  }
  return m;
}

/** Back-compat: the normal and roughness maps of a fabric. */
export function getFabricPBRTextures(fabric: FabricMaterial) {
  const m = getFabricMaps(fabric);
  return { normalMap: m.normalMap, roughnessMap: m.roughnessMap };
}

// ───────────────────────── material ─────────────────────────

/** How each construction scatters light: specular strength, sheen and roughness ranges. */
const OPTICS: Record<Construction, { spec: number; sheen: number; sheenRough: number; rough: [number, number]; aniso?: number }> = {
  jersey: { spec: 0.22, sheen: 0.55, sheenRough: 0.55, rough: [0.82, 0.95] },
  terry: { spec: 0.15, sheen: 0.7, sheenRough: 0.65, rough: [0.88, 1] },
  interlock: { spec: 0.4, sheen: 0.45, sheenRough: 0.45, rough: [0.6, 0.8] },
  denim: { spec: 0.25, sheen: 0.3, sheenRough: 0.6, rough: [0.8, 0.95] },
  'wool-twill': { spec: 0.2, sheen: 0.6, sheenRough: 0.7, rough: [0.8, 0.95] },
  linen: { spec: 0.25, sheen: 0.35, sheenRough: 0.6, rough: [0.78, 0.92] },
  satin: { spec: 0.9, sheen: 0.35, sheenRough: 0.3, rough: [0.25, 0.4], aniso: 0.75 },
  chiffon: { spec: 0.5, sheen: 0.5, sheenRough: 0.4, rough: [0.45, 0.65], aniso: 0.3 },
  leather: { spec: 0.6, sheen: 0.1, sheenRough: 0.5, rough: [0.45, 0.65] },
  velvet: { spec: 0.1, sheen: 1, sheenRough: 0.35, rough: [0.9, 1] },
  plain: { spec: 0.3, sheen: 0.4, sheenRough: 0.6, rough: [0.75, 0.92] },
};

/**
 * Physically based fabric material.
 * `uvScaleMeters`: garment size (m) covered by one unit of UV (draped garments use metric UVs: 1).
 * `uvRepeat` (legacy): tiles per UV unit; used only when uvScaleMeters is not given.
 */
export function createCalibratedFabricMaterial(
  fabric: FabricMaterial,
  options: { uvScaleMeters?: number; uvRepeat?: number; wireframe?: boolean; useStrainColors?: boolean } = {}
): THREE.MeshPhysicalMaterial {
  const { wireframe = false, useStrainColors = false } = options;
  const plain = wireframe || useStrainColors;
  const maps = getFabricMaps(fabric);
  const optics = OPTICS[maps.construction];
  const repeat = options.uvScaleMeters !== undefined || options.uvRepeat === undefined
    ? ((options.uvScaleMeters ?? 1) * 1000) / maps.tileMm
    : options.uvRepeat;
  // per-material copies so each garment can use its own repeat (the pixel data is shared)
  const tex = (t: THREE.Texture) => {
    const c = t.clone();
    c.repeat.set(repeat, repeat);
    c.needsUpdate = true;
    return c;
  };
  const base = new THREE.Color(fabric.baseColor);
  const mat = new THREE.MeshPhysicalMaterial({
    color: useStrainColors ? 0xffffff : plain ? base : 0xffffff, // the colour map carries the dyed colour
    map: plain ? null : tex(maps.map),
    normalMap: plain ? null : tex(maps.normalMap),
    normalScale: new THREE.Vector2(1, 1),
    roughnessMap: plain ? null : tex(maps.roughnessMap),
    roughness: THREE.MathUtils.clamp(fabric.roughness, optics.rough[0], optics.rough[1]) * (plain ? 1 : 1.6), // map G ≈ 0.5–0.6
    metalness: 0,
    specularIntensity: optics.spec,
    sheen: plain ? 0 : optics.sheen,
    sheenRoughness: optics.sheenRough,
    // fabric sheen is the colour of the fibres, lightened: fuzz scatters back slightly paler light
    sheenColor: base.clone().lerp(new THREE.Color(1, 1, 1), maps.construction === 'velvet' ? 0.35 : 0.2),
    anisotropy: plain ? 0 : optics.aniso ?? 0,
    anisotropyRotation: Math.PI / 2, // along the warp (texture v)
    wireframe,
    vertexColors: useStrainColors,
    side: THREE.DoubleSide,
    shadowSide: THREE.DoubleSide,
  });
  if (maps.construction === 'chiffon' && !plain) {
    mat.transparent = true;
    mat.opacity = 0.82;
  }
  return mat;
}
