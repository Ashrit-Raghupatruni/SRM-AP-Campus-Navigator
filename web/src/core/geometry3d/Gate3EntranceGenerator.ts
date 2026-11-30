import * as THREE from 'three';
import { ArchitecturalMeshResult, createBoxMesh } from './MeshUtils';
import { latLngToLocal } from '../geo';

/**
 * Generates procedural circular SRM University-AP Gold Emblem + "SRM" lettering texture.
 */
function createSrmEmblemTexture(withText = true): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = withText ? size * 0.40 : size / 2;
  const r = withText ? 62 : 96;

  // Outer gold ring
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#d4af37';
  ctx.stroke();

  // Inner gold ring + crest mark
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#facc15';
  ctx.stroke();

  ctx.fillStyle = '#fde68a';
  ctx.font = `bold ${withText ? 26 : 38}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SRM', cx, cy);

  if (withText) {
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 36px Inter, Arial, sans-serif';
    ctx.fillText('SRM-AP', cx, size * 0.80);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a light-grey checkered paving paver texture for the pedestrian promenade.
 */
function createCheckeredPaverTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, size, size);

  const tileSize = 64;
  ctx.fillStyle = '#cbd5e1';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;

  for (let y = 0; y < size; y += tileSize) {
    for (let x = 0; x < size; x += tileSize) {
      if ((x / tileSize + y / tileSize) % 2 === 0) {
        ctx.fillRect(x, y, tileSize, tileSize);
      }
      ctx.strokeRect(x, y, tileSize, tileSize);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural 3D Architectural Reconstruction for Gate 3 (Academic & East Entrance).
 * Matches the authentic aerial photograph on the East Perimeter Road (X ≈ 186.0, Z ≈ -35.5):
 * - Swept Delta-Chevron / Triangular Canopy (28m wide base, 18m forward sweep pointing West into campus)
 * - Heavy dark-charcoal perimeter fascia band (#1E2530) & off-white concrete roof deck (#F1F5F9)
 * - 18.5m Stepped Dark-Charcoal Monolith Tower / Spire with Gold SRM Emblem & crest
 * - Elongated Streamlined White Central Security Guardhouse (#F8FAFC) with panoramic tinted glass
 * - Paved Teardrop Roundabout Island with Alternating Black & White Striped Curbs
 * - Left (South) Teardrop Green Lawn Island & Right (North) Rounded Green Lawn Island
 * - Tiled Checkered Pedestrian Promenade (4m wide grid pavers) parallel to the main avenue
 * - Linear Avenue of Slender Tropical Palm Trees & Lush Ornamental Canopy Trees
 */
export class Gate3EntranceGenerator {
  static generate(isNight = false, facilitiesGeoJSON?: any): ArchitecturalMeshResult {
    const group = new THREE.Group();
    const windows: { mesh: THREE.Mesh; nightColor: number; dayColor: number }[] = [];

    // Authentic Architectural Materials & Colors
    const COLOR_TOWER_CHARCOAL = 0x222a35;
    const COLOR_FASCIA_CHARCOAL = 0x1e2530;
    const COLOR_DECK_WHITE = 0xf1f5f9;
    const COLOR_CABIN_WHITE = 0xf8fafc;
    const COLOR_GLASS_TINT = 0x1e6b7b;
    const COLOR_NIGHT_WINDOW = 0x38bdf8;
    const COLOR_ROAD_ASPHALT = 0x334155;
    const COLOR_GRASS_LUSH = 0x22c55e;
    const COLOR_CURB_WHITE = 0xf8fafc;
    const COLOR_CURB_BLACK = 0x1e293b;
    const COLOR_PALM_TRUNK = 0x5c4033;
    const COLOR_PALM_FROND = 0x15803d;
    const COLOR_TREE_CANOPY = 0x166534;

    let gateX = 186.0;
    let gateZ = -35.5;

    if (facilitiesGeoJSON && facilitiesGeoJSON.features) {
      const gateFeature = facilitiesGeoJSON.features.find(
        (f: any) =>
          f.id === 'way/1472648746' ||
          (f.properties?.name?.includes('Gate - 3') || f.properties?.name?.includes('Gate 3'))
      );
      if (gateFeature?.geometry?.coordinates?.[0]) {
        let sumX = 0, sumZ = 0, count = 0;
        for (const [lng, lat] of gateFeature.geometry.coordinates[0]) {
          const p = latLngToLocal(lat, lng);
          sumX += p.x;
          sumZ += p.z;
          count++;
        }
        if (count > 0) {
          gateX = sumX / count;
          gateZ = sumZ / count;
        }
      }
    }

    const GATE_X = gateX;
    const GATE_Z = gateZ;

    // -------------------------------------------------------------
    // 1. Delta-Chevron / Triangular Canopy (Points West into campus)
    // -------------------------------------------------------------
    const CANOPY_Y = 5.8;
    const CANOPY_THICKNESS = 0.75;
    const BASE_X = GATE_X + 2.5; // East perimeter line
    const APEX_X = GATE_X - 14.5; // West forward tip
    const HALF_W = 14.0; // 28m total width

    // Delta-chevron 2D shape in XZ plane (extruded vertically in Y)
    const canopyShape = new THREE.Shape();
    canopyShape.moveTo(BASE_X, -HALF_W);
    canopyShape.lineTo(APEX_X, 0);
    canopyShape.lineTo(BASE_X, HALF_W);
    canopyShape.closePath();

    const canopyGeo = new THREE.ExtrudeGeometry(canopyShape, {
      depth: CANOPY_THICKNESS,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.15,
      bevelThickness: 0.15,
    });
    // Extrude geometry defaults to Z-extrusion; rotate to lie flat horizontally in XZ plane
    canopyGeo.rotateX(Math.PI / 2);
    canopyGeo.translate(0, CANOPY_Y + CANOPY_THICKNESS, 0);

    const deckMat = new THREE.MeshStandardMaterial({
      color: COLOR_DECK_WHITE,
      roughness: 0.35,
      metalness: 0.15,
    });
    const canopyMesh = new THREE.Mesh(canopyGeo, deckMat);
    canopyMesh.castShadow = true;
    canopyMesh.receiveShadow = true;
    group.add(canopyMesh);

    // Dark-charcoal perimeter fascia rim
    const rimMat = new THREE.MeshStandardMaterial({
      color: COLOR_FASCIA_CHARCOAL,
      roughness: 0.45,
      metalness: 0.35,
    });
    const rimGeo = new THREE.BoxGeometry(0.5, CANOPY_THICKNESS + 0.3, 2 * HALF_W + 1.2);
    const rimEast = new THREE.Mesh(rimGeo, rimMat);
    rimEast.position.set(BASE_X + 0.2, CANOPY_Y + CANOPY_THICKNESS / 2, GATE_Z);
    group.add(rimEast);

    // Diagonal fascia eaves
    const diagLen = Math.hypot(BASE_X - APEX_X, HALF_W);
    const diagAngle = Math.atan2(HALF_W, BASE_X - APEX_X);
    for (const side of [-1, 1]) {
      const diagFascia = new THREE.Mesh(
        new THREE.BoxGeometry(diagLen + 0.5, CANOPY_THICKNESS + 0.3, 0.45),
        rimMat
      );
      diagFascia.position.set(
        (BASE_X + APEX_X) / 2,
        CANOPY_Y + CANOPY_THICKNESS / 2,
        GATE_Z + (side * HALF_W) / 2
      );
      diagFascia.rotation.y = -side * diagAngle;
      group.add(diagFascia);
    }

    // Underside warm soffit downlights
    for (let dx = -10; dx <= 0; dx += 3.5) {
      for (const dz of [-4, 0, 4]) {
        if (Math.abs(dz) < (1 - Math.abs(dx) / 14) * HALF_W - 1) {
          const lightGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.08, 8);
          const lightMat = new THREE.MeshBasicMaterial({ color: isNight ? 0xfef08a : 0xe2e8f0 });
          const lightMesh = new THREE.Mesh(lightGeo, lightMat);
          lightMesh.position.set(GATE_X + dx, CANOPY_Y - 0.02, GATE_Z + dz);
          group.add(lightMesh);
        }
      }
    }

    // -------------------------------------------------------------
    // 2. Stepped Dark-Charcoal Monolith Tower Spire (~18.5m Tall)
    // -------------------------------------------------------------
    const spireMat = new THREE.MeshStandardMaterial({
      color: COLOR_TOWER_CHARCOAL,
      roughness: 0.42,
      metalness: 0.28,
    });

    const spireShape = new THREE.Shape();
    spireShape.moveTo(-2.2, CANOPY_Y);
    spireShape.lineTo(-2.2, 13.8);
    spireShape.lineTo(-0.4, 16.2);
    spireShape.lineTo(-0.4, 18.5);
    spireShape.lineTo(2.0, 16.8);
    spireShape.lineTo(2.0, CANOPY_Y);
    spireShape.closePath();

    const spireGeo = new THREE.ExtrudeGeometry(spireShape, {
      depth: 3.2,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.1,
      bevelThickness: 0.1,
    });
    spireGeo.translate(0, 0, -1.6);
    const spireMesh = new THREE.Mesh(spireGeo, spireMat);
    spireMesh.position.set(GATE_X + 1.2, 0, GATE_Z);
    spireMesh.castShadow = true;
    group.add(spireMesh);

    // Gold SRM Emblem plates on East (external road) and West (campus interior) spire faces
    const emblemTex = createSrmEmblemTexture(true);
    const emblemMat = new THREE.MeshStandardMaterial({
      map: emblemTex,
      transparent: true,
      roughness: 0.35,
      metalness: 0.4,
      emissive: isNight ? 0x78350f : 0x000000,
      emissiveIntensity: isNight ? 0.55 : 0.0,
    });
    const emblemEast = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), emblemMat);
    emblemEast.position.set(GATE_X + 1.2, 15.2, GATE_Z + 1.65);
    const emblemWest = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), emblemMat);
    emblemWest.position.set(GATE_X + 1.2, 15.2, GATE_Z - 1.65);
    emblemWest.rotation.y = Math.PI;
    group.add(emblemEast, emblemWest);

    // -------------------------------------------------------------
    // 3. Central Streamlined Security Guardhouse Cabin
    // -------------------------------------------------------------
    const CABIN_MIN_X = GATE_X - 12.5;
    const CABIN_MAX_X = GATE_X - 4.5;
    const CABIN_MIN_Z = GATE_Z - 2.2;
    const CABIN_MAX_Z = GATE_Z + 2.2;
    const CABIN_H = 3.6;

    const cabinBody = createBoxMesh(
      CABIN_MIN_X,
      CABIN_MAX_X,
      0,
      CABIN_H,
      CABIN_MIN_Z,
      CABIN_MAX_Z,
      COLOR_CABIN_WHITE,
      0.25,
      0.08
    );
    const cabinRoofTrim = createBoxMesh(
      CABIN_MIN_X - 0.2,
      CABIN_MAX_X + 0.2,
      CABIN_H,
      CABIN_H + 0.3,
      CABIN_MIN_Z - 0.2,
      CABIN_MAX_Z + 0.2,
      COLOR_FASCIA_CHARCOAL,
      0.4,
      0.2
    );
    group.add(cabinBody, cabinRoofTrim);

    // Panoramic observation window bands
    const winNorth = createBoxMesh(
      CABIN_MIN_X + 0.8,
      CABIN_MAX_X - 0.8,
      1.1,
      2.6,
      CABIN_MIN_Z - 0.12,
      CABIN_MIN_Z + 0.12,
      COLOR_GLASS_TINT,
      0.2,
      0.15,
      isNight ? COLOR_NIGHT_WINDOW : 0x0d4a5a,
      isNight ? 0.85 : 0.25
    );
    const winSouth = createBoxMesh(
      CABIN_MIN_X + 0.8,
      CABIN_MAX_X - 0.8,
      1.1,
      2.6,
      CABIN_MAX_Z - 0.12,
      CABIN_MAX_Z + 0.12,
      COLOR_GLASS_TINT,
      0.2,
      0.15,
      isNight ? COLOR_NIGHT_WINDOW : 0x0d4a5a,
      isNight ? 0.85 : 0.25
    );
    const winWest = createBoxMesh(
      CABIN_MIN_X - 0.12,
      CABIN_MIN_X + 0.12,
      1.1,
      2.6,
      CABIN_MIN_Z + 0.4,
      CABIN_MAX_Z - 0.4,
      COLOR_GLASS_TINT,
      0.2,
      0.15,
      isNight ? COLOR_NIGHT_WINDOW : 0x0d4a5a,
      isNight ? 0.85 : 0.25
    );
    group.add(winNorth, winSouth, winWest);
    windows.push(
      { mesh: winNorth, nightColor: COLOR_NIGHT_WINDOW, dayColor: COLOR_GLASS_TINT },
      { mesh: winSouth, nightColor: COLOR_NIGHT_WINDOW, dayColor: COLOR_GLASS_TINT },
      { mesh: winWest, nightColor: COLOR_NIGHT_WINDOW, dayColor: COLOR_GLASS_TINT }
    );

    // Flanking Outer Abutment Piers (Left & Right of Entry/Exit Portals)
    for (const side of [-1, 1]) {
      const pierZ = GATE_Z + side * (HALF_W - 1.5);
      const pier = createBoxMesh(
        GATE_X - 1.0,
        GATE_X + 2.0,
        0,
        CANOPY_Y,
        pierZ - 1.2,
        pierZ + 1.2,
        COLOR_CABIN_WHITE,
        0.5,
        0.05
      );
      group.add(pier);

      // Steel vehicle barrier gate arm
      const barrier = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.9, 5.5),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.7 })
      );
      barrier.position.set(GATE_X - 2.0, 0.85, GATE_Z + side * 6.5);
      group.add(barrier);
    }

    // -------------------------------------------------------------
    // 4. Teardrop Roundabout Island with Alternating B&W Striped Curbs
    // -------------------------------------------------------------
    const curbWhiteMat = new THREE.MeshStandardMaterial({ color: COLOR_CURB_WHITE, roughness: 0.8 });
    const curbBlackMat = new THREE.MeshStandardMaterial({ color: COLOR_CURB_BLACK, roughness: 0.8 });

    // Curb blocks wrapping around the central guardhouse
    const addCurbBlock = (x: number, z: number, angle = 0, isWhite = true) => {
      const curb = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 0.25, 0.35),
        isWhite ? curbWhiteMat : curbBlackMat
      );
      curb.position.set(x, 0.12, z);
      curb.rotation.y = angle;
      group.add(curb);
    };

    // North curb line of guardhouse island
    let segIdx = 0;
    for (let x = CABIN_MIN_X - 1.5; x <= CABIN_MAX_X + 1.5; x += 0.65) {
      addCurbBlock(x, CABIN_MIN_Z - 0.7, 0, segIdx++ % 2 === 0);
    }
    // South curb line of guardhouse island
    for (let x = CABIN_MIN_X - 1.5; x <= CABIN_MAX_X + 1.5; x += 0.65) {
      addCurbBlock(x, CABIN_MAX_Z + 0.7, 0, segIdx++ % 2 === 0);
    }
    // Rounded west apex curb
    for (let a = -Math.PI / 2; a <= Math.PI / 2; a += Math.PI / 6) {
      const cx = CABIN_MIN_X - 1.5 + Math.cos(a) * 1.5;
      const cz = GATE_Z + Math.sin(a) * 1.5;
      addCurbBlock(cx, cz, a, segIdx++ % 2 === 0);
    }

    // -------------------------------------------------------------
    // 5. Landscaped Green Islands (South & North) with Trees
    // -------------------------------------------------------------
    const grassMat = new THREE.MeshStandardMaterial({
      color: COLOR_GRASS_LUSH,
      roughness: 0.85,
      metalness: 0.05,
    });

    // Helper: Procedural Tree (Trunk + Foliage)
    const addCanopyTree = (tx: number, tz: number, scale = 1.0) => {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22 * scale, 0.32 * scale, 3.2 * scale, 8),
        new THREE.MeshStandardMaterial({ color: 0x4a3728, roughness: 0.9 })
      );
      trunk.position.set(tx, 1.6 * scale, tz);
      trunk.castShadow = true;

      const canopy = new THREE.Mesh(
        new THREE.SphereGeometry(2.0 * scale, 8, 8),
        new THREE.MeshStandardMaterial({ color: COLOR_TREE_CANOPY, roughness: 0.75 })
      );
      canopy.position.set(tx, 3.8 * scale, tz);
      canopy.castShadow = true;
      group.add(trunk, canopy);
    };

    // Helper: Slender Tropical Palm Tree
    const addPalmTree = (px: number, pz: number, height = 5.5) => {
      const palmTrunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.22, height, 8),
        new THREE.MeshStandardMaterial({ color: COLOR_PALM_TRUNK, roughness: 0.85 })
      );
      palmTrunk.position.set(px, height / 2, pz);
      palmTrunk.rotation.z = (Math.random() - 0.5) * 0.08;
      group.add(palmTrunk);

      // Radial palm fronds
      for (let f = 0; f < 8; f++) {
        const frondAngle = (f / 8) * Math.PI * 2;
        const frond = new THREE.Mesh(
          new THREE.BoxGeometry(2.2, 0.08, 0.5),
          new THREE.MeshStandardMaterial({ color: COLOR_PALM_FROND, roughness: 0.65 })
        );
        frond.position.set(
          px + Math.cos(frondAngle) * 0.9,
          height - 0.1,
          pz + Math.sin(frondAngle) * 0.9
        );
        frond.rotation.y = frondAngle;
        frond.rotation.z = 0.35;
        group.add(frond);
      }
    };

    // South Green Island (Left in photo: X in [GATE_X - 32, GATE_X - 10], Z in [GATE_Z + 12, GATE_Z + 30])
    const southLawn = new THREE.Mesh(
      new THREE.CylinderGeometry(11.0, 11.5, 0.3, 16),
      grassMat
    );
    southLawn.position.set(GATE_X - 22.0, 0.15, GATE_Z + 20.0);
    southLawn.scale.set(1.1, 1.0, 0.85);
    southLawn.receiveShadow = true;
    group.add(southLawn);

    // Trees inside South Green Island
    addCanopyTree(GATE_X - 24.0, GATE_Z + 18.0, 1.15);
    addCanopyTree(GATE_X - 18.0, GATE_Z + 22.0, 1.0);
    addCanopyTree(GATE_X - 26.0, GATE_Z + 23.0, 0.9);

    // Two-wheeler motorcycle parking curb along South Island edge
    const bikeCurb = new THREE.Mesh(
      new THREE.BoxGeometry(14.0, 0.1, 2.8),
      new THREE.MeshStandardMaterial({ color: COLOR_ROAD_ASPHALT, roughness: 0.8 })
    );
    bikeCurb.position.set(GATE_X - 22.0, 0.05, GATE_Z + 31.0);
    group.add(bikeCurb);

    // North Green Island (Right in photo: X in [GATE_X - 32, GATE_X - 10], Z in [GATE_Z - 30, GATE_Z - 12])
    const northLawn = new THREE.Mesh(
      new THREE.CylinderGeometry(10.0, 10.5, 0.3, 16),
      grassMat
    );
    northLawn.position.set(GATE_X - 22.0, 0.15, GATE_Z - 20.0);
    northLawn.scale.set(1.1, 1.0, 0.85);
    northLawn.receiveShadow = true;
    group.add(northLawn);

    // Trees inside North Green Island
    addCanopyTree(GATE_X - 24.0, GATE_Z - 18.0, 1.1);
    addCanopyTree(GATE_X - 19.0, GATE_Z - 23.0, 0.95);

    // -------------------------------------------------------------
    // 6. Checkered Pedestrian Promenade & Linear Palm Avenue
    // -------------------------------------------------------------
    const promenadeW = 4.2;
    const promenadeL = 48.0;
    const promenadeStartX = GATE_X - 16.0;
    const promenadeCenterX = promenadeStartX - promenadeL / 2;
    const promenadeZ = GATE_Z - 8.2;

    const paverTex = createCheckeredPaverTexture();
    const paverMat = new THREE.MeshStandardMaterial({
      map: paverTex,
      roughness: 0.65,
      metalness: 0.05,
    });
    const promenadeMesh = new THREE.Mesh(
      new THREE.BoxGeometry(promenadeL, 0.12, promenadeW),
      paverMat
    );
    promenadeMesh.position.set(promenadeCenterX, 0.06, promenadeZ);
    promenadeMesh.receiveShadow = true;
    group.add(promenadeMesh);

    // Linear Green Buffer Strip between Roadway and Promenade
    const bufferMesh = new THREE.Mesh(
      new THREE.BoxGeometry(promenadeL, 0.15, 1.6),
      grassMat
    );
    bufferMesh.position.set(promenadeCenterX, 0.08, GATE_Z - 5.3);
    group.add(bufferMesh);

    // Row of Slender Tropical Palm Trees along the green buffer strip
    for (let px = promenadeStartX - 3.0; px >= promenadeStartX - promenadeL + 3.0; px -= 6.5) {
      addPalmTree(px, GATE_Z - 5.3, 5.2 + Math.random() * 0.8);
    }

    // User data for selection & inspector
    const bldgName = 'Gate 3 (East Academic Entrance)';
    group.userData = { name: bldgName, category: 'Gate', floors: 1 };

    return {
      group,
      windows,
      labelPos: new THREE.Vector3(GATE_X, 18.5 + 4.0, GATE_Z),
      name: bldgName,
      category: 'Gate',
      color: '#38bdf8',
      floors: 1,
    };
  }
}
