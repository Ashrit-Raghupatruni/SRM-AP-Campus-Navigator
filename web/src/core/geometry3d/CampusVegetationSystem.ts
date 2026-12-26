import * as THREE from 'three';
import { latLngToLocal } from '../geo';

type Vec2 = { x: number; z: number };

interface PolyRegion {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  ring: Vec2[];
}

interface LineSeg {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  halfWidth: number;
}

interface TreePlacement {
  x: number;
  z: number;
  scale: number;
  rotY: number;
  colorHex: number;
}

export interface CampusVegetationResult {
  group: THREE.Group;
  updateWind: (timeSeconds: number) => void;
  dispose: () => void;
  stats: {
    treesSmall: number;
    treesMedium: number;
    treesLarge: number;
    palms: number;
    shrubs: number;
    grassClusters: number;
  };
}

/** Deterministic seeded PRNG (Mulberry32) */
function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pointInRing(x: number, z: number, ring: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i].x, zi = ring[i].z;
    const xj = ring[j].x, zj = ring[j].z;
    const intersect = (zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToSegmentSq(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-8) return (px - ax) * (px - ax) + (pz - az) * (pz - az);
  let t = ((px - ax) * dx + (pz - az) * dz) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx;
  const cz = az + t * dz;
  return (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
}

function extractPolygons(geojson: any, margin: number): PolyRegion[] {
  const out: PolyRegion[] = [];
  if (!geojson?.features) return out;

  const pushRing = (raw: any[]) => {
    if (!Array.isArray(raw) || raw.length < 3) return;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    const ring: Vec2[] = [];
    for (const pt of raw) {
      if (!Array.isArray(pt) || pt.length < 2) continue;
      const p = latLngToLocal(pt[1], pt[0]);
      ring.push(p);
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    if (ring.length >= 3) {
      out.push({
        minX: minX - margin,
        maxX: maxX + margin,
        minZ: minZ - margin,
        maxZ: maxZ + margin,
        ring,
      });
    }
  };

  for (const f of geojson.features) {
    const geom = f?.geometry;
    if (!geom?.coordinates) continue;
    if (geom.type === 'Polygon') {
      pushRing(geom.coordinates[0]);
    } else if (geom.type === 'MultiPolygon') {
      for (const poly of geom.coordinates) pushRing(poly?.[0]);
    }
  }
  return out;
}

function extractLineSegments(geojson: any, halfWidth: number): LineSeg[] {
  const segs: LineSeg[] = [];
  if (!geojson?.features) return segs;

  const pushCoords = (coords: any[]) => {
    if (!Array.isArray(coords) || coords.length < 2) return;
    for (let i = 0; i < coords.length - 1; i++) {
      const a = latLngToLocal(coords[i][1], coords[i][0]);
      const b = latLngToLocal(coords[i + 1][1], coords[i + 1][0]);
      segs.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, halfWidth });
    }
  };

  for (const f of geojson.features) {
    const geom = f?.geometry;
    if (!geom?.coordinates) continue;
    if (geom.type === 'LineString') {
      pushCoords(geom.coordinates);
    } else if (geom.type === 'MultiLineString') {
      for (const line of geom.coordinates) pushCoords(line);
    }
  }
  return segs;
}

/**
 * Applies lightweight vertex wind sway to a MeshStandardMaterial.
 * Uses instanceMatrix[3].xz automatically when USE_INSTANCING is defined.
 */
function createWindMaterial(
  baseColor: number,
  roughness: number,
  swayAmp: number,
  timeUniform: { value: number }
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness,
    metalness: 0.0,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = timeUniform;
    shader.uniforms.uSwayAmp = { value: swayAmp };
    shader.vertexShader =
      `uniform float uTime;\nuniform float uSwayAmp;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float phase = 0.0;
        #ifdef USE_INSTANCING
          phase = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.17;
        #endif
        float heightWeight = clamp((position.y - 0.5) * 0.25, 0.0, 1.0);
        transformed.x += sin(uTime * 1.45 + phase) * uSwayAmp * heightWeight;
        transformed.z += cos(uTime * 1.15 + phase * 1.3) * uSwayAmp * 0.65 * heightWeight;
        `
      );
  };
  return mat;
}

/**
 * Stage 3: Instanced procedural campus vegetation system with polygon + road/path
 * width exclusion, vertex wind shader, and valid instance bounding spheres.
 */
export class CampusVegetationSystem {
  static generate(
    isNight: boolean,
    datasets: {
      buildingsGeoJSON?: any;
      roadsGeoJSON?: any;
      pathsGeoJSON?: any;
      sportsGeoJSON?: any;
    }
  ): CampusVegetationResult {
    const group = new THREE.Group();
    group.name = 'CampusVegetationSystem';

    const rng = createRng(20261226);
    const timeUniform = { value: 0 };

    const disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] } = {
      geometries: [],
      materials: [],
    };

    // Strict exclusion masks: polygon boundaries + actual road/path widths
    const buildingPolys = extractPolygons(datasets.buildingsGeoJSON, 3.0);
    const sportsPolys = extractPolygons(datasets.sportsGeoJSON, 2.5);
    const roadSegs = extractLineSegments(datasets.roadsGeoJSON, 5.5);
    const pathSegs = extractLineSegments(datasets.pathsGeoJSON, 2.6);

    const isBlocked = (x: number, z: number, extraMargin = 0): boolean => {
      for (const p of buildingPolys) {
        if (x >= p.minX - extraMargin && x <= p.maxX + extraMargin && z >= p.minZ - extraMargin && z <= p.maxZ + extraMargin) {
          if (pointInRing(x, z, p.ring) || extraMargin > 0) return true;
        }
      }
      for (const p of sportsPolys) {
        if (x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ) {
          if (pointInRing(x, z, p.ring)) return true;
        }
      }
      for (const s of roadSegs) {
        const w = s.halfWidth + extraMargin;
        if (distToSegmentSq(x, z, s.ax, s.az, s.bx, s.bz) <= w * w) return true;
      }
      for (const s of pathSegs) {
        const w = s.halfWidth + extraMargin * 0.5;
        if (distToSegmentSq(x, z, s.ax, s.az, s.bx, s.bz) <= w * w) return true;
      }
      return false;
    };

    const paletteDay = [0x164b2a, 0x315d32, 0x3f783c, 0x568c43, 0x79a95a];
    const paletteNight = [0x0d2f1a, 0x1c3a1d, 0x254824, 0x325228, 0x456634];
    const pickColor = () => {
      const arr = isNight ? paletteNight : paletteDay;
      return arr[Math.floor(rng() * arr.length)];
    };

    const smallTrees: TreePlacement[] = [];
    const medTrees: TreePlacement[] = [];
    const largeTrees: TreePlacement[] = [];
    const palms: TreePlacement[] = [];
    const shrubs: TreePlacement[] = [];
    const grassClusters: TreePlacement[] = [];

    const tryAdd = (list: TreePlacement[], x: number, z: number, scaleMin: number, scaleMax: number, extraMargin = 0.8) => {
      if (isBlocked(x, z, extraMargin)) return false;
      list.push({
        x,
        z,
        scale: scaleMin + rng() * (scaleMax - scaleMin),
        rotY: rng() * Math.PI * 2,
        colorHex: pickColor(),
      });
      return true;
    };

    // Derive exact campus bounding box from real GeoJSON building & sports footprints
    let cMinX = Infinity, cMaxX = -Infinity, cMinZ = Infinity, cMaxZ = -Infinity;
    for (const p of [...buildingPolys, ...sportsPolys]) {
      if (p.minX < cMinX) cMinX = p.minX;
      if (p.maxX > cMaxX) cMaxX = p.maxX;
      if (p.minZ < cMinZ) cMinZ = p.minZ;
      if (p.maxZ > cMaxZ) cMaxZ = p.maxZ;
    }
    const pad = 10.0;
    if (!Number.isFinite(cMinX)) {
      cMinX = -200; cMaxX = 220; cMinZ = -220; cMaxZ = 120;
    } else {
      cMinX -= pad; cMaxX += pad; cMinZ -= pad; cMaxZ += pad;
    }

    // 1. Campus perimeter belts strictly aligned to actual outer boundary
    const addLine = (
      x1: number, z1: number, x2: number, z2: number, spacing: number,
      target: TreePlacement[], sMin: number, sMax: number, jitter = 1.2
    ) => {
      const dx = x2 - x1, dz = z2 - z1;
      const count = Math.max(2, Math.floor(Math.hypot(dx, dz) / spacing));
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        tryAdd(target, x1 + dx * t + (rng() - 0.5) * jitter, z1 + dz * t + (rng() - 0.5) * jitter, sMin, sMax, 1.0);
      }
    };

    // North & South outer perimeter
    addLine(cMinX, cMinZ, cMaxX, cMinZ, 9.5, largeTrees, 0.9, 1.3, 1.6);
    addLine(cMinX, cMaxZ, cMaxX, cMaxZ, 9.5, largeTrees, 0.9, 1.3, 1.6);
    // West & East outer perimeter
    addLine(cMinX, cMinZ, cMinX, cMaxZ, 9.5, largeTrees, 0.9, 1.3, 1.6);
    addLine(cMaxX, cMinZ, cMaxX, cMaxZ, 9.5, medTrees, 0.85, 1.25, 1.6);

    // 2. Natural scattered trees, shrubs & grass clusters strictly inside campus bounds
    for (let i = 0; i < 260; i++) {
      const x = cMinX + 4 + rng() * Math.max(1, cMaxX - cMinX - 8);
      const z = cMinZ + 4 + rng() * Math.max(1, cMaxZ - cMinZ - 8);
      const roll = rng();
      if (roll < 0.22) tryAdd(smallTrees, x, z, 0.75, 1.1, 1.0);
      else if (roll < 0.42) tryAdd(medTrees, x, z, 0.85, 1.2, 1.2);
      else if (roll < 0.52) tryAdd(largeTrees, x, z, 0.9, 1.25, 1.5);
      else if (roll < 0.76) tryAdd(shrubs, x, z, 0.65, 1.15, 0.5);
      else tryAdd(grassClusters, x, z, 0.7, 1.35, 0.2);
    }

    // Shared materials
    const trunkMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x3b2618 : 0x5c3a21,
      roughness: 0.92,
    });
    const foliageMat = createWindMaterial(0xffffff, 0.88, 0.16, timeUniform);
    const shrubMat = createWindMaterial(0xffffff, 0.9, 0.08, timeUniform);
    const grassMat = createWindMaterial(0xffffff, 0.92, 0.12, timeUniform);
    disposables.materials.push(trunkMat, foliageMat, shrubMat, grassMat);

    const buildInstanced = (
      list: TreePlacement[],
      geom: THREE.BufferGeometry,
      mat: THREE.Material,
      offsetY: number,
      useColor: boolean,
      castShadow: boolean
    ) => {
      if (list.length === 0) return;
      disposables.geometries.push(geom);
      const mesh = new THREE.InstancedMesh(geom, mat, list.length);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;

      const dummy = new THREE.Object3D();
      const color = new THREE.Color();
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        dummy.position.set(t.x, offsetY * t.scale, t.z);
        dummy.rotation.set(0, t.rotY, 0);
        dummy.scale.setScalar(t.scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        if (useColor) {
          color.setHex(t.colorHex);
          mesh.setColorAt(i, color);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (useColor && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      if (mesh.boundingSphere) mesh.boundingSphere.radius += 2.0; // pad for wind sway
      group.add(mesh);
    };

    // Build all 6 vegetation archetypes
    buildInstanced(smallTrees, new THREE.CylinderGeometry(0.14, 0.22, 2.0, 6), trunkMat, 1.0, false, true);
    buildInstanced(smallTrees, new THREE.IcosahedronGeometry(1.35, 1), foliageMat, 2.6, true, true);

    buildInstanced(medTrees, new THREE.CylinderGeometry(0.2, 0.32, 3.0, 7), trunkMat, 1.5, false, true);
    buildInstanced(medTrees, new THREE.IcosahedronGeometry(2.0, 1), foliageMat, 3.8, true, true);

    buildInstanced(largeTrees, new THREE.CylinderGeometry(0.28, 0.44, 3.8, 7), trunkMat, 1.9, false, true);
    buildInstanced(largeTrees, new THREE.IcosahedronGeometry(2.8, 1), foliageMat, 4.9, true, true);

    buildInstanced(palms, new THREE.CylinderGeometry(0.16, 0.26, 6.2, 7), trunkMat, 3.1, false, true);
    buildInstanced(palms, new THREE.ConeGeometry(2.4, 1.5, 6), foliageMat, 6.4, true, true);

    buildInstanced(shrubs, new THREE.DodecahedronGeometry(0.95, 0), shrubMat, 0.55, true, true);
    buildInstanced(grassClusters, new THREE.ConeGeometry(0.35, 0.7, 5), grassMat, 0.3, true, false);

    return {
      group,
      updateWind: (t: number) => {
        timeUniform.value = t;
      },
      dispose: () => {
        for (const g of disposables.geometries) g.dispose();
        for (const m of disposables.materials) m.dispose();
      },
      stats: {
        treesSmall: smallTrees.length,
        treesMedium: medTrees.length,
        treesLarge: largeTrees.length,
        palms: palms.length,
        shrubs: shrubs.length,
        grassClusters: grassClusters.length,
      },
    };
  }
}
