import * as THREE from 'three';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

interface CachedEntry {
  set: PBRTextureSet;
  refCount: number;
}

function hash2D(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function valueNoise2D(x: number, y: number, period: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;

  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const x0 = ((xi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y0 = ((yi % period) + period) % period;
  const y1 = (y0 + 1) % period;

  const n00 = hash2D(x0, y0, seed);
  const n10 = hash2D(x1, y0, seed);
  const n01 = hash2D(x0, y1, seed);
  const n11 = hash2D(x1, y1, seed);

  const nx0 = n00 + u * (n10 - n00);
  const nx1 = n01 + u * (n11 - n01);
  return nx0 + v * (nx1 - nx0);
}

function fbmTileable(u: number, v: number, baseFreq: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;

  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2D(u * freq, v * freq, freq, seed + i * 17) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

function configureTexture(tex: THREE.CanvasTexture, repeatX: number, repeatY: number, isColor: boolean): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Reference-safe cached procedural PBR texture generator.
 * Call acquire* to obtain a shared texture set and release() when a group is disposed.
 */
export class ProceduralTextureFactory {
  private static cache = new Map<string, CachedEntry>();

  static acquireTurf(isNight: boolean, repeat = 48): PBRTextureSet {
    const key = `turf_${isNight ? 'night' : 'day'}_${repeat}`;
    const existing = this.cache.get(key);
    if (existing) {
      existing.refCount++;
      return existing.set;
    }

    const size = 256;
    const colorCanvas = document.createElement('canvas');
    const roughCanvas = document.createElement('canvas');
    const bumpCanvas = document.createElement('canvas');
    colorCanvas.width = roughCanvas.width = bumpCanvas.width = size;
    colorCanvas.height = roughCanvas.height = bumpCanvas.height = size;

    const cCtx = colorCanvas.getContext('2d')!;
    const rCtx = roughCanvas.getContext('2d')!;
    const bCtx = bumpCanvas.getContext('2d')!;

    const cImg = cCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      const v = y / size;
      // Very subtle mowing-lane modulation
      const stripe = 0.5 + 0.5 * Math.sin(v * Math.PI * 2 * 4);
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const macro = fbmTileable(u, v, 4, 3, 101);
        const micro = fbmTileable(u, v, 16, 2, 211);
        const soilPatch = Math.max(0, (macro - 0.68) * 2.2);

        let r: number;
        let g: number;
        let b: number;

        if (isNight) {
          r = 16 + micro * 10 + soilPatch * 14;
          g = 48 + macro * 18 + micro * 14 + stripe * 4 - soilPatch * 12;
          b = 26 + micro * 8 + soilPatch * 6;
        } else {
          r = 46 + macro * 20 + micro * 18 + soilPatch * 36;
          g = 112 + macro * 28 + micro * 22 + stripe * 7 - soilPatch * 18;
          b = 54 + macro * 12 + micro * 10 + soilPatch * 10;
        }

        const idx = (y * size + x) * 4;
        cImg.data[idx] = Math.min(255, Math.max(0, r));
        cImg.data[idx + 1] = Math.min(255, Math.max(0, g));
        cImg.data[idx + 2] = Math.min(255, Math.max(0, b));
        cImg.data[idx + 3] = 255;

        const roughVal = Math.min(255, Math.max(190, Math.round(212 + (micro - 0.5) * 42 + soilPatch * 20)));
        rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = roughVal;
        rImg.data[idx + 3] = 255;

        const bumpVal = Math.min(255, Math.max(0, Math.round(128 + (micro - 0.5) * 90 + (macro - 0.5) * 35)));
        bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bumpVal;
        bImg.data[idx + 3] = 255;
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);

    const set: PBRTextureSet = {
      map: configureTexture(new THREE.CanvasTexture(colorCanvas), repeat, repeat, true),
      roughnessMap: configureTexture(new THREE.CanvasTexture(roughCanvas), repeat, repeat, false),
      bumpMap: configureTexture(new THREE.CanvasTexture(bumpCanvas), repeat, repeat, false),
    };

    this.cache.set(key, { set, refCount: 1 });
    return set;
  }

  static release(key: string): void {
    const entry = this.cache.get(key);
    if (!entry) return;
    entry.refCount--;
    if (entry.refCount <= 0) {
      entry.set.map.dispose();
      entry.set.roughnessMap.dispose();
      entry.set.bumpMap.dispose();
      this.cache.delete(key);
    }
  }

  static getTurfKey(isNight: boolean, repeat = 48): string {
    return `turf_${isNight ? 'night' : 'day'}_${repeat}`;
  }
}
