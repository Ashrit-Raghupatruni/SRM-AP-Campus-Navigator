import * as THREE from 'three';
import { ArchitecturalMeshResult, createBoxMesh } from './MeshUtils';
import { latLngToLocal } from '../geo';

/**
 * Procedural 3D Architectural Reconstruction for "The Flying Umbrella" (Academic Complex Spaceframe Canopy).
 * Matches the 4 architectural reference renders:
 * - Floats cleanly 4+ meters above V-Block (21.6m) & Homi Bhabha (21.6m) at Y = 25.5m - 26.8m
 * - 6 x 3 modular warm-sandstone translucent canopy bays with white diagonal lattice trusses
 * - Exact point-to-point flared white tree columns on dark square base plinths (zero floating struts)
 * - Two crisp white skybridges spanning the open central courtyard at 2F & 4F
 * - Front Gatehouse kiosk, rectangular hedge planters, courtyard tree rows & back red/yellow shrub planters
 */
export class AcademicComplexCanopyGenerator {
  static generate(buildingsGeoJSON?: any, isNight: boolean = false): ArchitecturalMeshResult {
    const group = new THREE.Group();
    const windows: { mesh: THREE.Mesh; nightColor: number; dayColor: number }[] = [];

    const CANOPY_COLOR = 0xe5dec9;       // Warm sandstone-tinted translucent canopy panels
    const TREE_COLUMN_COLOR = 0xffffff;  // Crisp white tubular tree columns
    const COLOR_PLINTH_DARK = 0x1e293b;  // Dark square base plinths
    const COLOR_SKYBRIDGE_GLASS = 0x1e6b7b;
    const COLOR_NIGHT_WINDOW = 0x38bdf8;

    // Default V-Block & Homi Bhabha bounds
    let vMinX = 69.0, vMaxX = 151.0, minZ = -178.0, maxZ = -117.1;
    let hMinX = 167.5, hMaxX = 209.1;

    if (buildingsGeoJSON && buildingsGeoJSON.features) {
      const v = buildingsGeoJSON.features.find(
        (f: any) =>
          f.properties?.name?.toLowerCase().includes('v block') ||
          f.properties?.name?.toLowerCase().includes('sarabhai')
      );
      const h = buildingsGeoJSON.features.find(
        (f: any) =>
          f.properties?.name?.toLowerCase().includes('bhabha') ||
          f.properties?.name?.toLowerCase().includes('homi')
      );

      if (v?.geometry?.coordinates?.[0]) {
        const coords = v.geometry.coordinates[0];
        vMinX = Math.min(...coords.map(([lng, lat]: [number, number]) => latLngToLocal(lat, lng).x));
        vMaxX = Math.max(...coords.map(([lng, lat]: [number, number]) => latLngToLocal(lat, lng).x));
        minZ = Math.min(...coords.map(([lng, lat]: [number, number]) => latLngToLocal(lat, lng).z));
        maxZ = Math.max(...coords.map(([lng, lat]: [number, number]) => latLngToLocal(lat, lng).z));
      }
      if (h?.geometry?.coordinates?.[0]) {
        const coords = h.geometry.coordinates[0];
        hMinX = Math.min(...coords.map(([lng, lat]: [number, number]) => latLngToLocal(lat, lng).x));
        hMaxX = Math.max(...coords.map(([lng, lat]: [number, number]) => latLngToLocal(lat, lng).x));
      }
    }

    const CANOPY_MIN_X = vMinX - 8.0;
    const CANOPY_MAX_X = hMaxX + 8.0;
    const CANOPY_MIN_Z = minZ - 9.0;
    const CANOPY_MAX_Z = maxZ + 9.0;
    const CANOPY_W = CANOPY_MAX_X - CANOPY_MIN_X;
    const CANOPY_L = CANOPY_MAX_Z - CANOPY_MIN_Z;
    const CANOPY_CX = (CANOPY_MIN_X + CANOPY_MAX_X) / 2;
    const CANOPY_CZ = (CANOPY_MIN_Z + CANOPY_MAX_Z) / 2;

    // Elevated cleanly above both 6F V-Block (21.6m) and Homi Bhabha (21.6m)
    const CANOPY_BOT_Y = 25.5;
    const CANOPY_TOP_Y = 26.8;

    // 1. 6 x 3 Modular Translucent Space-Frame Canopy Deck
    const roofDeckGeo = new THREE.BoxGeometry(CANOPY_W, 0.22, CANOPY_L);
    const roofDeckMat = new THREE.MeshStandardMaterial({
      color: CANOPY_COLOR,
      roughness: 0.45,
      metalness: 0.1,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    });
    const roofDeck = new THREE.Mesh(roofDeckGeo, roofDeckMat);
    roofDeck.position.set(CANOPY_CX, CANOPY_TOP_Y, CANOPY_CZ);
    roofDeck.castShadow = true;
    roofDeck.receiveShadow = true;
    group.add(roofDeck);

    // White 6x3 grid beams + diagonal truss webbing inside each bay (Image 3)
    const gridBeamMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.1 });
    const colsX = 6;
    const rowsZ = 3;
    const bayW = CANOPY_W / colsX;
    const bayL = CANOPY_L / rowsZ;

    for (let ix = 0; ix <= colsX; ix++) {
      const x = CANOPY_MIN_X + ix * bayW;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, CANOPY_L + 0.6), gridBeamMat);
      beam.position.set(x, CANOPY_TOP_Y + 0.05, CANOPY_CZ);
      group.add(beam);
    }
    for (let iz = 0; iz <= rowsZ; iz++) {
      const z = CANOPY_MIN_Z + iz * bayL;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(CANOPY_W + 0.6, 0.4, 0.6), gridBeamMat);
      beam.position.set(CANOPY_CX, CANOPY_TOP_Y + 0.05, z);
      group.add(beam);
    }

    // Diagonal lattice X-ribs inside each of the 18 bays
    const diagLen = Math.hypot(bayW, bayL);
    const diagAngle = Math.atan2(bayL, bayW);
    for (let ix = 0; ix < colsX; ix++) {
      for (let iz = 0; iz < rowsZ; iz++) {
        const bx = CANOPY_MIN_X + (ix + 0.5) * bayW;
        const bz = CANOPY_MIN_Z + (iz + 0.5) * bayL;

        const d1 = new THREE.Mesh(new THREE.BoxGeometry(diagLen, 0.16, 0.22), gridBeamMat);
        d1.position.set(bx, CANOPY_TOP_Y + 0.02, bz);
        d1.rotation.y = diagAngle;

        const d2 = new THREE.Mesh(new THREE.BoxGeometry(diagLen, 0.16, 0.22), gridBeamMat);
        d2.position.set(bx, CANOPY_TOP_Y + 0.02, bz);
        d2.rotation.y = -diagAngle;

        group.add(d1, d2);
      }
    }

    // 2. Exact Point-to-Point Flared Tubular White Tree Columns (zero floating X struts)
    const trunkMat = new THREE.MeshStandardMaterial({ color: TREE_COLUMN_COLOR, roughness: 0.3, metalness: 0.15 });
    const plinthBaseMat = new THREE.MeshStandardMaterial({ color: COLOR_PLINTH_DARK, roughness: 0.7 });
    const plinthBaseGeo = new THREE.BoxGeometry(1.6, 0.35, 1.6);

    const colTopY = 21.0;
    const trunkGeo = new THREE.CylinderGeometry(0.42, 0.52, colTopY, 12);
    const upVec = new THREE.Vector3(0, 1, 0);

    const addStrut = (start: THREE.Vector3, end: THREE.Vector3) => {
      const dir = new THREE.Vector3().subVectors(end, start);
      const len = dir.length();
      const strutGeo = new THREE.CylinderGeometry(0.16, 0.2, len, 8);
      const strut = new THREE.Mesh(strutGeo, trunkMat);
      strut.position.copy(start).addScaledVector(dir, 0.5);
      strut.quaternion.setFromUnitVectors(upVec, dir.normalize());
      group.add(strut);
    };

    const courtyardMidX = (vMaxX + hMinX) / 2;
    const treeColPositions: { x: number; z: number }[] = [];

    // Perimeter South & North column rows aligned to the 6 canopy bays
    for (let ix = 0; ix <= colsX; ix += 1) {
      const cx = CANOPY_MIN_X + (ix + 0.5) * bayW;
      if (cx > CANOPY_MAX_X - 2) continue;
      treeColPositions.push({ x: cx, z: maxZ + 4.2 });
      treeColPositions.push({ x: cx, z: minZ - 4.2 });
    }
    // Central courtyard columns
    treeColPositions.push(
      { x: courtyardMidX - 3.8, z: CANOPY_CZ - 12 },
      { x: courtyardMidX + 3.8, z: CANOPY_CZ - 12 },
      { x: courtyardMidX - 3.8, z: CANOPY_CZ + 12 },
      { x: courtyardMidX + 3.8, z: CANOPY_CZ + 12 }
    );

    for (const pos of treeColPositions) {
      const basePlinth = new THREE.Mesh(plinthBaseGeo, plinthBaseMat);
      basePlinth.position.set(pos.x, 0.175, pos.z);
      group.add(basePlinth);

      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.set(pos.x, colTopY / 2, pos.z);
      trunk.castShadow = true;
      group.add(trunk);

      const topOrigin = new THREE.Vector3(pos.x, colTopY, pos.z);
      const flareSpread = 4.0;
      const flareOffsets = [
        [flareSpread, 0],
        [-flareSpread, 0],
        [0, flareSpread],
        [0, -flareSpread],
      ];
      for (const [ox, oz] of flareOffsets) {
        addStrut(topOrigin, new THREE.Vector3(pos.x + ox, CANOPY_BOT_Y + 0.8, pos.z + oz));
      }
    }

    // 3. Two Multi-Tier White Skybridges Spanning Open Courtyard (Images 1, 2, 4)
    const bridgeLevels = [
      { yMin: 6.8, yMax: 9.4 },
      { yMin: 12.8, yMax: 15.4 },
    ];
    for (const b of bridgeLevels) {
      const floorSlab = createBoxMesh(vMaxX - 0.2, hMinX + 0.2, b.yMin, b.yMin + 0.45, CANOPY_CZ - 4.0, CANOPY_CZ + 4.0, 0xffffff, 0.35, 0.1);
      const roofSlab = createBoxMesh(vMaxX - 0.2, hMinX + 0.2, b.yMax - 0.45, b.yMax, CANOPY_CZ - 4.0, CANOPY_CZ + 4.0, 0xf8fafc, 0.35, 0.1);
      const nGlass = createBoxMesh(
        vMaxX,
        hMinX,
        b.yMin + 0.45,
        b.yMax - 0.45,
        CANOPY_CZ - 4.0,
        CANOPY_CZ - 3.8,
        COLOR_SKYBRIDGE_GLASS,
        0.25,
        0.15,
        isNight ? COLOR_NIGHT_WINDOW : 0x0d4a5a,
        isNight ? 0.85 : 0.22
      );
      const sGlass = createBoxMesh(
        vMaxX,
        hMinX,
        b.yMin + 0.45,
        b.yMax - 0.45,
        CANOPY_CZ + 3.8,
        CANOPY_CZ + 4.0,
        COLOR_SKYBRIDGE_GLASS,
        0.25,
        0.15,
        isNight ? COLOR_NIGHT_WINDOW : 0x0d4a5a,
        isNight ? 0.85 : 0.22
      );
      group.add(floorSlab, roofSlab, nGlass, sGlass);
      windows.push(
        { mesh: nGlass, nightColor: COLOR_NIGHT_WINDOW, dayColor: COLOR_SKYBRIDGE_GLASS },
        { mesh: sGlass, nightColor: COLOR_NIGHT_WINDOW, dayColor: COLOR_SKYBRIDGE_GLASS }
      );
    }

    // 4. Front Gatehouse Security Kiosk (Images 1, 2, 5)
    const kioskX = hMaxX - 6.0;
    const kioskZ = maxZ + 6.5;
    const kioskBody = createBoxMesh(kioskX - 4.5, kioskX + 4.5, 0, 3.2, kioskZ - 2.2, kioskZ + 2.2, 0xf8fafc, 0.4, 0.1);
    const kioskWin = createBoxMesh(kioskX - 3.8, kioskX + 3.8, 1.1, 2.3, kioskZ + 2.15, kioskZ + 2.3, 0x1e293b, 0.2, 0.4);
    const kioskEmblem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.85, 0.2, 16),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.4 })
    );
    kioskEmblem.rotation.x = Math.PI / 2;
    kioskEmblem.position.set(kioskX - 2.2, 3.7, kioskZ + 2.0);
    group.add(kioskBody, kioskWin, kioskEmblem);

    // 5. Perimeter Landscaping: Hedge Planters, Courtyard Trees & Back Red/Yellow Shrubs (Images 1-5)
    const trunkBrownMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
    const leafGreenMat = new THREE.MeshStandardMaterial({ color: 0x2e6f1e, roughness: 0.8 });
    const hedgeGreenMat = new THREE.MeshStandardMaterial({ color: 0x3f7d20, roughness: 0.85 });
    const redShrubMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.8 });
    const yellowShrubMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.8 });

    const addStreetTree = (tx: number, tz: number, scale = 1.0) => {
      const tTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.24 * scale, 2.8 * scale, 8), trunkBrownMat);
      tTrunk.position.set(tx, 1.4 * scale, tz);
      const tCrown = new THREE.Mesh(new THREE.SphereGeometry(1.9 * scale, 12, 10), leafGreenMat);
      tCrown.position.set(tx, 3.6 * scale, tz);
      tCrown.castShadow = true;
      group.add(tTrunk, tCrown);
    };

    // Front South Boulevard Rectangular Hedge Planters & Trees
    for (let x = vMinX + 4; x <= hMaxX - 12; x += 13.5) {
      if (x > vMaxX - 2 && x < hMinX + 2) continue;
      const hedge = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.95, 1.8), hedgeGreenMat);
      hedge.position.set(x, 0.475, maxZ + 6.5);
      hedge.castShadow = true;
      group.add(hedge);
      addStreetTree(x, maxZ + 4.8, 1.05);
    }

    // Two neat rows of small spherical courtyard trees between V-Block & Homi Bhabha
    for (let z = minZ + 6; z <= maxZ - 4; z += 7.5) {
      addStreetTree(vMaxX + 4.0, z, 0.65);
      addStreetTree(hMinX - 4.0, z, 0.65);
    }

    // Back/North Promenade Square Planters with Red & Yellow Ornamental Shrubs (Images 4 & 5)
    for (let x = vMinX + 10; x <= hMaxX - 8; x += 18.0) {
      const bedBase = createBoxMesh(x - 3.2, x + 3.2, 0, 0.35, minZ - 9.0, minZ - 3.8, 0x1e293b, 0.7);
      const bedGrass = createBoxMesh(x - 2.9, x + 2.9, 0.35, 0.45, minZ - 8.7, minZ - 4.1, 0x3f7d20, 0.9);
      const redDome = new THREE.Mesh(new THREE.SphereGeometry(1.05, 10, 8), redShrubMat);
      redDome.position.set(x - 1.2, 0.95, minZ - 6.4);
      const yellowDome = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), yellowShrubMat);
      yellowDome.position.set(x + 1.2, 0.85, minZ - 6.4);
      group.add(bedBase, bedGrass, redDome, yellowDome);
      addStreetTree(x + 8.5, minZ - 5.5, 1.0);
    }

    return {
      group,
      windows,
      labelPos: new THREE.Vector3(CANOPY_CX, CANOPY_TOP_Y + 4.5, CANOPY_CZ),
      name: 'Academic Complex (Mega Canopy)',
      category: 'Academic',
      color: '#38bdf8',
      floors: 6,
    };
  }
}
