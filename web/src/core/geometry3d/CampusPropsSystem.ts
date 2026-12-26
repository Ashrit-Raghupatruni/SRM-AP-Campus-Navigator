import * as THREE from 'three';
import { latLngToLocal } from '../geo';

type Vec2 = { x: number; z: number };

interface PropTransform {
  x: number;
  z: number;
  rotY: number;
}

interface PolyRegion {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  ring: Vec2[];
}

export interface CampusPropsResult {
  group: THREE.Group;
  dispose: () => void;
  stats: {
    benches: number;
    streetlights: number;
    dustbins: number;
    signboards: number;
    bikeStands: number;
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
      out.push({ minX: minX - margin, maxX: maxX + margin, minZ: minZ - margin, maxZ: maxZ + margin, ring });
    }
  };
  for (const f of geojson.features) {
    const geom = f?.geometry;
    if (!geom?.coordinates) continue;
    if (geom.type === 'Polygon') pushRing(geom.coordinates[0]);
    else if (geom.type === 'MultiPolygon') {
      for (const poly of geom.coordinates) pushRing(poly?.[0]);
    }
  }
  return out;
}

/**
 * Stage 5: Instanced campus street assets (benches, streetlights, dustbins,
 * signboards, bicycle stands) aligned cleanly along path/road edges with
 * strict building & sports court exclusion checks.
 */
export class CampusPropsSystem {
  static generate(
    isNight: boolean,
    datasets: {
      buildingsGeoJSON?: any;
      roadsGeoJSON?: any;
      pathsGeoJSON?: any;
      sportsGeoJSON?: any;
    }
  ): CampusPropsResult {
    const group = new THREE.Group();
    group.name = 'CampusPropsSystem';

    const disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] } = {
      geometries: [],
      materials: [],
    };

    const buildingPolys = extractPolygons(datasets.buildingsGeoJSON, 2.2);
    const sportsPolys = extractPolygons(datasets.sportsGeoJSON, 1.8);

    const isBlocked = (x: number, z: number): boolean => {
      for (const p of buildingPolys) {
        if (x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ && pointInRing(x, z, p.ring)) {
          return true;
        }
      }
      for (const p of sportsPolys) {
        if (x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ && pointInRing(x, z, p.ring)) {
          return true;
        }
      }
      return false;
    };

    const benches: PropTransform[] = [];
    const streetlights: PropTransform[] = [];
    const dustbins: PropTransform[] = [];
    const signboards: PropTransform[] = [];
    const bikeStands: PropTransform[] = [];

    // Sample path edges for benches, dustbins, signboards & pedestrian lamps
    if (datasets.pathsGeoJSON?.features) {
      let segIndex = 0;
      for (const f of datasets.pathsGeoJSON.features) {
        const coords = f?.geometry?.type === 'LineString' ? f.geometry.coordinates : null;
        if (!coords || coords.length < 2) continue;

        for (let i = 0; i < coords.length - 1; i++) {
          const a = latLngToLocal(coords[i][1], coords[i][0]);
          const b = latLngToLocal(coords[i + 1][1], coords[i + 1][0]);
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const len = Math.hypot(dx, dz);
          if (len < 12) continue;

          const nx = -dz / len;
          const nz = dx / len;
          const rotY = Math.atan2(dx, dz);
          const midX = (a.x + b.x) / 2;
          const midZ = (a.z + b.z) / 2;

          // Place props 2.8m outside the path centerline
          const side = segIndex % 2 === 0 ? 1 : -1;
          const px = midX + nx * 2.8 * side;
          const pz = midZ + nz * 2.8 * side;

          if (!isBlocked(px, pz)) {
            if (segIndex % 4 === 0) {
              streetlights.push({ x: px, z: pz, rotY });
            } else if (segIndex % 2 === 0) {
              benches.push({ x: px, z: pz, rotY });
            }
            if (segIndex % 3 === 0) dustbins.push({ x: px + (dx / len) * 2.2, z: pz + (dz / len) * 2.2, rotY });
            if (segIndex % 5 === 0) signboards.push({ x: px - (dx / len) * 2.6, z: pz - (dz / len) * 2.6, rotY });
            if (segIndex % 11 === 0 && bikeStands.length < 8) bikeStands.push({ x: px + nx * 1.4 * side, z: pz + nz * 1.4 * side, rotY });
          }
          segIndex++;
        }
      }
    }

    // Shared materials
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.65 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8d5b3c, roughness: 0.85, metalness: 0.05 });
    const binMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.7, metalness: 0.1 });
    const signMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.2 });
    const lampHeadMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0xfef08a : 0xe2e8f0,
      emissive: isNight ? 0xfbbf24 : 0x000000,
      emissiveIntensity: isNight ? 1.8 : 0.0,
      roughness: 0.3,
    });
    disposables.materials.push(metalMat, woodMat, binMat, signMat, lampHeadMat);

    const addInstanced = (
      list: PropTransform[],
      geom: THREE.BufferGeometry,
      mat: THREE.Material,
      yOffset: number,
      castShadow = true
    ) => {
      if (list.length === 0) return;
      disposables.geometries.push(geom);
      const mesh = new THREE.InstancedMesh(geom, mat, list.length);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;

      const dummy = new THREE.Object3D();
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        dummy.position.set(p.x, yOffset, p.z);
        dummy.rotation.set(0, p.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      group.add(mesh);
    };

    // Benches (slatted seat + backrest + dual metal legs)
    addInstanced(benches, new THREE.BoxGeometry(1.85, 0.09, 0.54), woodMat, 0.48);
    addInstanced(benches, new THREE.BoxGeometry(1.85, 0.36, 0.08), woodMat, 0.78);
    addInstanced(benches, new THREE.BoxGeometry(1.6, 0.45, 0.1), metalMat, 0.23);

    // Streetlights (flush dark-grey mounting plate + slim vertical pole + modern LED head)
    addInstanced(streetlights, new THREE.CylinderGeometry(0.18, 0.2, 0.06, 8), metalMat, 0.03);
    addInstanced(streetlights, new THREE.CylinderGeometry(0.055, 0.085, 4.6, 8), metalMat, 2.33);
    addInstanced(streetlights, new THREE.BoxGeometry(0.32, 0.12, 0.52), lampHeadMat, 4.66, false);

    // Dustbins (body + wider green lid rim for clear readability)
    addInstanced(dustbins, new THREE.CylinderGeometry(0.28, 0.22, 0.85, 10), binMat, 0.43);
    addInstanced(dustbins, new THREE.CylinderGeometry(0.31, 0.31, 0.1, 10), signMat, 0.88);

    // Signboards (post + larger blue/white directional panel)
    addInstanced(signboards, new THREE.CylinderGeometry(0.06, 0.06, 2.3, 6), metalMat, 1.15);
    addInstanced(signboards, new THREE.BoxGeometry(1.25, 0.68, 0.08), signMat, 2.15);

    // Bicycle stands (base pad + rack bar + wheel loops)
    addInstanced(bikeStands, new THREE.BoxGeometry(2.8, 0.1, 1.0), metalMat, 0.05);
    addInstanced(bikeStands, new THREE.BoxGeometry(2.5, 0.62, 0.08), metalMat, 0.38);

    return {
      group,
      dispose: () => {
        for (const g of disposables.geometries) g.dispose();
        for (const m of disposables.materials) m.dispose();
      },
      stats: {
        benches: benches.length,
        streetlights: streetlights.length,
        dustbins: dustbins.length,
        signboards: signboards.length,
        bikeStands: bikeStands.length,
      },
    };
  }
}
