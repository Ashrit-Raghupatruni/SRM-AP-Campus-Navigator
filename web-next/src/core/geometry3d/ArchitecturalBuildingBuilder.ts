import * as THREE from 'three';
import { ArchitecturalMeshResult } from './MeshUtils';
import { CVRamanBlockGenerator } from './CVRamanBlockGenerator';
import { SRBlockGenerator } from './SRBlockGenerator';
import { GangaHostelGenerator } from './GangaHostelGenerator';
import { VedavathiHostelGenerator } from './VedavathiHostelGenerator';
import { AnnapurnaMessGenerator } from './AnnapurnaMessGenerator';
import { AcademicComplexCanopyGenerator } from './AcademicComplexCanopyGenerator';
import { Gate1EntranceGenerator } from './Gate1EntranceGenerator';
import { Gate3EntranceGenerator } from './Gate3EntranceGenerator';
import { ModularHostelGenerator } from './ModularHostelGenerator';
import { AcademicPavilionGenerator } from './AcademicPavilionGenerator';
import { NABBlockGenerator } from './NABBlockGenerator';
import { latLngToLocal } from '../geo';
import { getBuildingFloors, getBuildingPalette } from './BuildingSpecs';

// Module-level shared geometries and material pool to eliminate thousands of per-window allocations
const SHARED_WINDOW_BOX_GEO = new THREE.BoxGeometry(2.4, 1.8, 0.4);
const windowMaterialPool = new Map<string, THREE.MeshStandardMaterial>();

function getWindowMaterial(color: number, nightColor: number, isNight: boolean): THREE.MeshStandardMaterial {
  const key = `${color}_${nightColor}_${isNight ? '1' : '0'}`;
  let mat = windowMaterialPool.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.1,
      metalness: 0.9,
      emissive: isNight ? nightColor : 0x000000,
      emissiveIntensity: isNight ? 0.8 : 0.0,
    });
    windowMaterialPool.set(key, mat);
  }
  return mat;
}

export class ArchitecturalBuildingBuilder {
  static buildCampus(
    buildingsGeoJSON: any,
    isNight: boolean,
    facilitiesGeoJSON?: any
  ): {
    buildingMeshes: THREE.Mesh[];
    windows: { mesh: THREE.Mesh; nightColor: number; dayColor: number }[];
    labels: { id: string; name: string; category: string; color: string; pos: THREE.Vector3; feature: any }[];
    rootGroup: THREE.Group;
  } {
    const rootGroup = new THREE.Group();
    const buildingMeshes: THREE.Mesh[] = [];
    const windows: { mesh: THREE.Mesh; nightColor: number; dayColor: number }[] = [];
    const labels: { id: string; name: string; category: string; color: string; pos: THREE.Vector3; feature: any }[] = [];

    if (!buildingsGeoJSON || !buildingsGeoJSON.features) {
      return { buildingMeshes, windows, labels, rootGroup };
    }

    // 1. Build Landmark Monument: Gate 1 Entrance at southern campus boulevard
    const gate1 = Gate1EntranceGenerator.generate(facilitiesGeoJSON);
    rootGroup.add(gate1.group);
    labels.push({
      id: 'gate_1',
      name: gate1.name,
      category: gate1.category,
      color: gate1.color,
      pos: gate1.labelPos,
      feature: null,
    });

    // 2. Build Landmark Architectural Canopy ("The Flying Umbrella") bridging V-Block & Homi Bhabha
    const canopy = AcademicComplexCanopyGenerator.generate(buildingsGeoJSON, isNight);
    rootGroup.add(canopy.group);
    labels.push({
      id: 'canopy_academic',
      name: canopy.name,
      category: canopy.category,
      color: canopy.color,
      pos: canopy.labelPos,
      feature: null,
    });

    // 3. Build Landmark Monument: Gate 3 (East Academic Entrance)
    const gate3 = Gate3EntranceGenerator.generate(facilitiesGeoJSON, isNight);
    rootGroup.add(gate3.group);
    windows.push(...gate3.windows);
    gate3.group.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.userData = { name: gate3.name, feature: null, floors: gate3.floors };
        buildingMeshes.push(child);
      }
    });
    labels.push({
      id: 'gate_3',
      name: gate3.name,
      category: gate3.category,
      color: gate3.color,
      pos: gate3.labelPos,
      feature: null,
    });

    // 4. Process All Polygons in buildings.geojson
    buildingsGeoJSON.features.forEach((feature: any, idx: number) => {
      const geom = feature.geometry;
      if (!geom || geom.type !== 'Polygon') return;

      const name = feature.properties?.name || `Academic Block ${idx + 1}`;
      const lower = name.toLowerCase();

      let result: ArchitecturalMeshResult | null = null;

      if (lower.includes('cv raman')) {
        result = CVRamanBlockGenerator.generate(feature, isNight);
      } else if (lower.includes('sr block') || lower.includes('radhakrishnan')) {
        result = SRBlockGenerator.generate(feature, isNight);
      } else if (lower.includes('ganga') || lower.includes('brahmaputra') || lower.includes('saraswathi')) {
        result = GangaHostelGenerator.generate(feature, isNight);
      } else if (lower.includes('vedavathi') || lower.includes('teesta') || lower.includes('teestha')) {
        result = VedavathiHostelGenerator.generate(feature, isNight);
      } else if (lower.includes('annapurna') || lower.includes('mess')) {
        result = AnnapurnaMessGenerator.generate(feature, isNight);
      } else if (
        lower.includes('yamuna') ||
        lower.includes('narmada') ||
        lower.includes('godavari') ||
        lower.includes('krishna') ||
        lower.includes('kaveri')
      ) {
        result = ModularHostelGenerator.generate(feature, isNight);
      } else if (lower.includes('nab') || lower.includes('new academic')) {
        result = NABBlockGenerator.generate(feature, isNight);
      } else if (lower.includes('x-lab') || lower.includes('xlab')) {
        result = AcademicPavilionGenerator.generate(feature, isNight, 'x_lab');
      } else if (lower.includes('jc bose') || lower.includes('j.c. bose') || lower.includes('jcbose')) {
        result = AcademicPavilionGenerator.generate(feature, isNight, 'jc_bose');
      } else if (lower.includes('v block') || lower.includes('v-block') || lower.includes('vikram')) {
        result = AcademicPavilionGenerator.generate(feature, isNight, 'v_block');
      } else if (lower.includes('homi') || lower.includes('bhabha')) {
        result = AcademicPavilionGenerator.generate(feature, isNight, 'homi_bhabha');
      } else if (lower.includes('office')) {
        result = AcademicPavilionGenerator.generate(feature, isNight, 'office');
      } else if (lower.includes('gate 3') || lower.includes('gate - 3')) {
        return; // Dedicated procedural Gate3EntranceGenerator already instantiated
      }

      if (result) {
        rootGroup.add(result.group);
        windows.push(...result.windows);

        // Gather all meshes for raycasting
        result.group.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.userData = { name: result!.name, feature, floors: result!.floors };
            buildingMeshes.push(child);
          }
        });

        labels.push({
          id: `label_${idx}`,
          name: `${result.name} (${result.floors}F)`,
          category: result.category,
          color: result.color,
          pos: result.labelPos,
          feature,
        });
        return;
      }

      // Default Academic & Administration Blocks (V-Block, X-Lab, JC Bose, Homi J Bhabha, Offices)
      const coords = geom.coordinates[0];
      if (!coords || coords.length < 3) return;

      const floors = getBuildingFloors(name);
      const floorH = 3.8;
      const totalHeight = floors * floorH;
      const palette = getBuildingPalette(name);

      const shape = new THREE.Shape();
      let sumX = 0;
      let sumZ = 0;

      for (let i = 0; i < coords.length; i++) {
        const [lng, lat] = coords[i];
        const local = latLngToLocal(lat, lng);
        sumX += local.x;
        sumZ += local.z;
        if (i === 0) shape.moveTo(local.x, local.z);
        else shape.lineTo(local.x, local.z);
      }

      const centerX = sumX / coords.length;
      const centerZ = sumZ / coords.length;

      const extrudeSettings: THREE.ExtrudeGeometryOptions = {
        depth: totalHeight,
        bevelEnabled: true,
        bevelSegments: 2,
        steps: floors,
        bevelSize: 0.5,
        bevelThickness: 0.5,
      };

      const extrudeGeo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
      extrudeGeo.rotateX(Math.PI / 2);
      extrudeGeo.translate(0, totalHeight, 0);

      const buildingMat = new THREE.MeshStandardMaterial({
        color: palette.wallColor,
        roughness: 0.55,
        metalness: 0.1,
        side: THREE.DoubleSide,
      });

      const buildingMesh = new THREE.Mesh(extrudeGeo, buildingMat);
      buildingMesh.castShadow = true;
      buildingMesh.receiveShadow = true;
      buildingMesh.userData = { name, feature, floors };
      rootGroup.add(buildingMesh);
      buildingMeshes.push(buildingMesh);

      // Floor horizontal division bands (cantilever slabs) - Reusing single slab geometry & material per building
      if (floors > 1) {
        const slabShapeGeo = new THREE.ShapeGeometry(shape);
        slabShapeGeo.rotateX(Math.PI / 2);
        const slabMat = new THREE.MeshStandardMaterial({
          color: palette.slabColor,
          roughness: 0.35,
          metalness: 0.1,
          side: THREE.DoubleSide,
        });
        for (let f = 1; f < floors; f++) {
          const slabMesh = new THREE.Mesh(slabShapeGeo, slabMat);
          slabMesh.position.y = f * floorH;
          rootGroup.add(slabMesh);
        }
      }

      // Parapet roof rim
      const roofShapeGeo = new THREE.ShapeGeometry(shape);
      roofShapeGeo.rotateX(Math.PI / 2);
      const roofMat = new THREE.MeshStandardMaterial({
        color: palette.roofColor,
        roughness: 0.7,
        metalness: 0.1,
        side: THREE.DoubleSide,
      });
      const roofMesh = new THREE.Mesh(roofShapeGeo, roofMat);
      roofMesh.position.y = totalHeight + 0.1;
      roofMesh.receiveShadow = true;
      rootGroup.add(roofMesh);

      // Window matrices along the perimeter walls - Reusing SHARED_WINDOW_BOX_GEO & pooled material
      const winMat = getWindowMaterial(palette.windowColor, palette.nightWindow, isNight);

      for (let f = 0; f < floors; f++) {
        const winY = f * floorH + 1.2;
        for (let i = 0; i < coords.length - 1; i++) {
          const [lng1, lat1] = coords[i];
          const [lng2, lat2] = coords[i + 1];
          const p1 = latLngToLocal(lat1, lng1);
          const p2 = latLngToLocal(lat2, lng2);

          const dx = p2.x - p1.x;
          const dz = p2.z - p1.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 8.0) {
            const numWindows = Math.floor(dist / 5.0);
            for (let w = 1; w <= numWindows; w++) {
              const t = w / (numWindows + 1);
              const wx = p1.x + dx * t;
              const wz = p1.z + dz * t;

              const angle = Math.atan2(dz, dx);
              const winMesh = new THREE.Mesh(SHARED_WINDOW_BOX_GEO, winMat);
              winMesh.position.set(wx, winY, wz);
              winMesh.rotation.y = -angle;
              rootGroup.add(winMesh);
              windows.push({ mesh: winMesh, nightColor: palette.nightWindow, dayColor: palette.windowColor });
            }
          }
        }
      }

      // Compute label position
      let labelCategory = 'Academic';
      let labelColor = '#38bdf8';
      if (lower.includes('hostel') || lower.includes('kaveri')) {
        labelCategory = 'Hostels';
        labelColor = '#f43f5e';
      } else if (lower.includes('mess') || lower.includes('annapurna')) {
        labelCategory = 'Food';
        labelColor = '#f59e0b';
      }

      labels.push({
        id: `label_${idx}`,
        name: `${name} (${floors}F)`,
        category: labelCategory,
        color: labelColor,
        pos: new THREE.Vector3(centerX, totalHeight + 4.5, centerZ),
        feature,
      });
    });

    return { buildingMeshes, windows, labels, rootGroup };
  }
}
