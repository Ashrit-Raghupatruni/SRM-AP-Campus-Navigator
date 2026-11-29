import * as THREE from 'three';
import { ArchitecturalMeshResult, createBoxMesh } from './MeshUtils';
import { latLngToLocal } from '../geo';

/**
 * Procedural 3D Architectural Reconstruction for "The Flying Umbrella" (Academic Complex Spaceframe Canopy).
 * Real-world photo alignment (from Photos 1, 2, 3, and 4):
 * - Massive continuous rectangular cantilevered spaceframe roof covering both V-Block and Homi J Bhabha Block.
 * - Spans over the central breezeway atrium canyon, connecting V-Block (west) and Homi Bhabha (east).
 * - Multi-tier skybridges linking V-Block and Homi Bhabha at floors 3, 5, and roof deck across the atrium.
 * - Flared 4-way branching structural steel "tree" columns (#F8FAFC) supporting the canopy spaceframe.
 * - Monumental dark horizontal slatted "ACADEMIC BLOCK" wall with golden SRM University AP emblem.
 * - Gate 3 Entrance Monument with "SRM University AP" signage and perimeter landscape flowerbeds.
 */
export class AcademicComplexCanopyGenerator {
  static generate(buildingsGeoJSON?: any, isNight: boolean = false): ArchitecturalMeshResult {
    const group = new THREE.Group();
    const windows: { mesh: THREE.Mesh; nightColor: number; dayColor: number }[] = [];

    const CANOPY_COLOR = 0xe5dec9;       // Warm sandstone-tinted translucent perforated roof panels (Image 6)
    const STEEL_TRUSS_COLOR = 0xf8fafc;  // Crisp white structural spaceframe webbing
    const TREE_COLUMN_COLOR = 0xffffff;  // Crisp white tubular tree columns
    const COLOR_PLINTH_DARK = 0x1e293b;  // Dark base plinths under canopy columns
    const COLOR_MONUMENT_WALL = 0x1e293b;// Dark charcoal monument pylon
    const COLOR_GOLD_MEDALLION = 0xf59e0b;// Golden brass SRM emblem
    const COLOR_SIGN_WHITE = 0xffffff;   // Crisp white lettering / signage
    const COLOR_SKYBRIDGE_WALL = 0xf8fafc;
    const COLOR_SKYBRIDGE_GLASS = 0x1e6b7b;
    const COLOR_NIGHT_WINDOW = 0x38bdf8;

    // Default or dynamically computed bounding center between V-Block and Homi Bhabha
    let vMinX = 28.5, vMaxX = 110.4, minZ = -113.4, maxZ = -53.0;
    let hMinX = 126.9, hMaxX = 168.5;

    if (buildingsGeoJSON && buildingsGeoJSON.features) {
      const v = buildingsGeoJSON.features.find((f: any) => f.properties?.name?.includes('V Block') || f.properties?.name?.includes('Sarabhai'));
      const h = buildingsGeoJSON.features.find((f: any) => f.properties?.name?.includes('Bhabha') || f.properties?.name?.includes('Homi'));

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

    // Canyon & Mega Canopy Span (Photo 1 & Photo 4 show it extends generously past both blocks)
    const CANOPY_MIN_X = vMinX - 8.0;   // ~20.5m
    const CANOPY_MAX_X = hMaxX + 8.0;   // ~176.5m
    const CANOPY_MIN_Z = minZ - 10.0;   // ~ -123.4m
    const CANOPY_MAX_Z = maxZ + 12.0;   // ~ -41.0m
    const CANOPY_W = CANOPY_MAX_X - CANOPY_MIN_X; // ~156m
    const CANOPY_L = CANOPY_MAX_Z - CANOPY_MIN_Z; // ~82m
    const CANOPY_CX = (CANOPY_MIN_X + CANOPY_MAX_X) / 2; // ~98.5m
    const CANOPY_CZ = (CANOPY_MIN_Z + CANOPY_MAX_Z) / 2; // ~ -82.2m

    const CANOPY_TOP_Y = 28.5; // Elevated above 7-story (25.2m) blocks with airflow gap
    const CANOPY_BOT_Y = 26.5;

    // 1. 6 x 3 Modular Translucent Space-Frame Canopy Deck (Image 6)
    const roofDeckGeo = new THREE.BoxGeometry(CANOPY_W, 0.25, CANOPY_L);
    const roofDeckMat = new THREE.MeshStandardMaterial({
      color: CANOPY_COLOR,
      roughness: 0.45,
      metalness: 0.2,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    });
    const roofDeck = new THREE.Mesh(roofDeckGeo, roofDeckMat);
    roofDeck.position.set(CANOPY_CX, CANOPY_TOP_Y, CANOPY_CZ);
    roofDeck.castShadow = true;
    roofDeck.receiveShadow = true;
    group.add(roofDeck);

    // Crisp white 6x3 modular structural grid ribs on top of the canopy (Image 6)
    const gridBeamMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.2 });
    const colsX = 6;
    const rowsZ = 3;
    for (let ix = 0; ix <= colsX; ix++) {
      const x = CANOPY_MIN_X + (ix / colsX) * CANOPY_W;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.45, CANOPY_L + 0.6), gridBeamMat);
      beam.position.set(x, CANOPY_TOP_Y + 0.05, CANOPY_CZ);
      group.add(beam);
    }
    for (let iz = 0; iz <= rowsZ; iz++) {
      const z = CANOPY_MIN_Z + (iz / rowsZ) * CANOPY_L;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(CANOPY_W + 0.6, 0.45, 0.65), gridBeamMat);
      beam.position.set(CANOPY_CX, CANOPY_TOP_Y + 0.05, z);
      group.add(beam);
    }

    // 2. 3D Triangular Pyramid Space-Frame Webbing (Visible underneath and from aerial view)
    const trussMat = new THREE.MeshStandardMaterial({
      color: STEEL_TRUSS_COLOR,
      roughness: 0.4,
      metalness: 0.6,
      wireframe: false,
    });

    const stepX = 14.0;
    const stepZ = 12.0;
    const pyramidGeo = new THREE.ConeGeometry(4.2, CANOPY_TOP_Y - CANOPY_BOT_Y, 4);
    pyramidGeo.rotateY(Math.PI / 4);

    for (let x = CANOPY_MIN_X + stepX; x < CANOPY_MAX_X - stepX / 2; x += stepX) {
      for (let z = CANOPY_MIN_Z + stepZ; z < CANOPY_MAX_Z - stepZ / 2; z += stepZ) {
        const node = new THREE.Mesh(pyramidGeo, trussMat);
        node.position.set(x, (CANOPY_TOP_Y + CANOPY_BOT_Y) / 2, z);
        group.add(node);
      }
    }

    // Longitudinal and transverse tubular chord beams
    for (let x = CANOPY_MIN_X + stepX; x < CANOPY_MAX_X; x += stepX * 2) {
      const beamGeo = new THREE.BoxGeometry(0.35, 0.35, CANOPY_L * 0.95);
      const beam = new THREE.Mesh(beamGeo, trussMat);
      beam.position.set(x, CANOPY_BOT_Y, CANOPY_CZ);
      group.add(beam);
    }
    for (let z = CANOPY_MIN_Z + stepZ; z < CANOPY_MAX_Z; z += stepZ * 2) {
      const beamGeo = new THREE.BoxGeometry(CANOPY_W * 0.95, 0.35, 0.35);
      const beam = new THREE.Mesh(beamGeo, trussMat);
      beam.position.set(CANOPY_CX, CANOPY_BOT_Y, z);
      group.add(beam);
    }

    // 3. Flared Tubular Steel "Tree" Columns (Authentic branching as seen in Photos 1 & 2)
    const treeColPositions = [
      // South entrance row (Photo 1 & Photo 2 foreground)
      { x: vMinX + 10.0, z: maxZ + 4.0 },
      { x: (vMinX + vMaxX) / 2, z: maxZ + 4.0 },
      { x: (vMaxX + hMinX) / 2 - 4.0, z: maxZ + 4.0 },
      { x: (vMaxX + hMinX) / 2 + 4.0, z: maxZ + 4.0 },
      { x: (hMinX + hMaxX) / 2, z: maxZ + 4.0 },
      { x: hMaxX - 6.0, z: maxZ + 4.0 },

      // Central Breezeway Atrium Columns (Photo 3)
      { x: (vMaxX + hMinX) / 2 - 4.5, z: CANOPY_CZ },
      { x: (vMaxX + hMinX) / 2 + 4.5, z: CANOPY_CZ },

      // North row
      { x: vMinX + 10.0, z: minZ - 4.0 },
      { x: (vMinX + vMaxX) / 2, z: minZ - 4.0 },
      { x: (vMaxX + hMinX) / 2, z: minZ - 4.0 },
      { x: (hMinX + hMaxX) / 2, z: minZ - 4.0 },
      { x: hMaxX - 6.0, z: minZ - 4.0 },
    ];

    const trunkMat = new THREE.MeshStandardMaterial({
      color: TREE_COLUMN_COLOR,
      roughness: 0.25,
      metalness: 0.3,
    });

    const trunkH = 20.5;
    const trunkGeo = new THREE.CylinderGeometry(0.55, 0.65, trunkH, 16);

    const plinthBaseMat = new THREE.MeshStandardMaterial({ color: COLOR_PLINTH_DARK, roughness: 0.7 });
    const plinthBaseGeo = new THREE.BoxGeometry(1.7, 0.35, 1.7);

    for (const pos of treeColPositions) {
      // Dark square base plinth (Images 1-5)
      const basePlinth = new THREE.Mesh(plinthBaseGeo, plinthBaseMat);
      basePlinth.position.set(pos.x, 0.175, pos.z);
      group.add(basePlinth);

      // Main vertical trunk
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.set(pos.x, trunkH / 2, pos.z);
      trunk.castShadow = true;
      group.add(trunk);

      // Flared 4-Way Diagonal Structural Branches (Photos 1, 2)
      for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 2) {
        const branchL = 7.5;
        const branchGeo = new THREE.CylinderGeometry(0.2, 0.3, branchL, 12);
        const branch = new THREE.Mesh(branchGeo, trunkMat);
        const branchOffsetX = Math.cos(angle) * 2.4;
        const branchOffsetZ = Math.sin(angle) * 2.4;
        branch.position.set(pos.x + branchOffsetX, trunkH + 2.8, pos.z + branchOffsetZ);
        branch.rotation.z = Math.cos(angle) * 0.42;
        branch.rotation.x = Math.sin(angle) * 0.42;
        branch.castShadow = true;
        group.add(branch);
      }
    }

    // 4. Multi-Tier Skybridges Connecting V-Block and Homi J Bhabha Block (Photo 3 & Photo 4)
    // Connecting spans across the central breezeway from vMaxX (~110.4m) to hMinX (~126.9m)
    const atriumBridgeMinX = vMaxX;
    const atriumBridgeMaxX = hMinX;
    const atriumCZ = (minZ + maxZ) / 2; // ~ -83m

    const bridgeLevels = [
      { yMin: 9.5, yMax: 13.0 },   // Level 3 Skybridge
      { yMin: 16.5, yMax: 20.0 },  // Level 5 Skybridge
      { yMin: 23.5, yMax: 26.5 },  // Level 7 / Roof Promenade Bridge
    ];

    for (const b of bridgeLevels) {
      // Floor Slab
      const slabMesh = createBoxMesh(
        atriumBridgeMinX - 0.2, atriumBridgeMaxX + 0.2,
        b.yMin, b.yMin + 0.4,
        atriumCZ - 4.5, atriumCZ + 4.5,
        0xffffff,
        0.3, 0.1
      );
      // Roof / Ceiling Slab
      const roofMesh = createBoxMesh(
        atriumBridgeMinX - 0.2, atriumBridgeMaxX + 0.2,
        b.yMax - 0.4, b.yMax,
        atriumCZ - 4.5, atriumCZ + 4.5,
        0xf8fafc,
        0.3, 0.1
      );
      // Glazed North and South Panoramic Enclosures
      const northGlass = createBoxMesh(
        atriumBridgeMinX, atriumBridgeMaxX,
        b.yMin + 0.4, b.yMax - 0.4,
        atriumCZ - 4.5, atriumCZ - 4.3,
        COLOR_SKYBRIDGE_GLASS,
        0.1, 0.8,
        isNight ? COLOR_NIGHT_WINDOW : 0x000000,
        isNight ? 0.85 : 0.0
      );
      const southGlass = createBoxMesh(
        atriumBridgeMinX, atriumBridgeMaxX,
        b.yMin + 0.4, b.yMax - 0.4,
        atriumCZ + 4.3, atriumCZ + 4.5,
        COLOR_SKYBRIDGE_GLASS,
        0.1, 0.8,
        isNight ? COLOR_NIGHT_WINDOW : 0x000000,
        isNight ? 0.85 : 0.0
      );
      group.add(slabMesh, roofMesh, northGlass, southGlass);
      windows.push(
        { mesh: northGlass, nightColor: COLOR_NIGHT_WINDOW, dayColor: COLOR_SKYBRIDGE_GLASS },
        { mesh: southGlass, nightColor: COLOR_NIGHT_WINDOW, dayColor: COLOR_SKYBRIDGE_GLASS }
      );
    }

    // 5. Monumental "ACADEMIC BLOCK" Pylon Wall (Photo 3)
    // Dark horizontal charcoal wall with circular golden SRM medallion positioned in the entrance plaza
    const pylonX = (vMaxX + hMinX) / 2; // ~118.6m
    const pylonZ = maxZ + 2.5;         // ~ -50.5m in front of atrium entrance

    const pylonWall = createBoxMesh(
      pylonX - 9.0, pylonX + 9.0,
      0, 5.8,
      pylonZ - 0.6, pylonZ + 0.6,
      COLOR_MONUMENT_WALL,
      0.45, 0.2
    );
    group.add(pylonWall);

    // Golden SRM Emblem Medallion
    const emblemGeo = new THREE.CylinderGeometry(1.6, 1.6, 0.25, 24);
    emblemGeo.rotateX(Math.PI / 2);
    const emblemMat = new THREE.MeshStandardMaterial({
      color: COLOR_GOLD_MEDALLION,
      roughness: 0.25,
      metalness: 0.85,
      emissive: isNight ? 0xd97706 : 0x000000,
      emissiveIntensity: isNight ? 0.5 : 0.0,
    });
    const emblem = new THREE.Mesh(emblemGeo, emblemMat);
    emblem.position.set(pylonX, 3.2, pylonZ + 0.65);
    group.add(emblem);

    // White horizontal title band
    const titleBand = createBoxMesh(
      pylonX - 7.5, pylonX + 7.5,
      1.1, 1.5,
      pylonZ + 0.62, pylonZ + 0.68,
      COLOR_SIGN_WHITE,
      0.3, 0.1
    );
    group.add(titleBand);

    // 6. Gate 3 Entrance Sign ("SRM University AP" Signboard, Photo 2)
    // Positioned near Gate 3 approach (X: ~140m, Z: -36m)
    const signX = 138.0;
    const signZ = -36.0;
    const signPostW = createBoxMesh(signX - 0.2, signX + 0.2, 0, 3.2, signZ - 3.0, signZ - 2.6, 0x475569);
    const signPostE = createBoxMesh(signX - 0.2, signX + 0.2, 0, 3.2, signZ + 2.6, signZ + 3.0, 0x475569);
    const signBoard = createBoxMesh(
      signX - 0.15, signX + 0.15,
      1.2, 3.2,
      signZ - 2.8, signZ + 2.8,
      0xffffff,
      0.2, 0.1
    );
    // Green shrub planter bed base for Gate 3 sign
    const signPlanter = createBoxMesh(
      signX - 1.2, signX + 1.2,
      0, 0.5,
      signZ - 3.5, signZ + 3.5,
      0x15803d,
      0.9, 0.05
    );
    group.add(signPostW, signPostE, signBoard, signPlanter);

    // 7. Front Gatehouse Kiosk + Landscaping Hedges, Courtyard Trees & Red/Yellow Planters (Images 1-5)
    // Low white security/gatehouse pavilion near front-right corner of Homi Bhabha
    const kioskX = hMaxX - 5.0;
    const kioskZ = maxZ + 6.5;
    const kioskBody = createBoxMesh(kioskX - 4.5, kioskX + 4.5, 0, 3.2, kioskZ - 2.2, kioskZ + 2.2, 0xf8fafc, 0.4, 0.1);
    const kioskWin = createBoxMesh(kioskX - 3.8, kioskX + 3.8, 1.1, 2.3, kioskZ + 2.15, kioskZ + 2.3, 0x1e293b, 0.2, 0.6);
    const kioskEmblem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 0.9, 0.2, 16),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.4 })
    );
    kioskEmblem.rotation.x = Math.PI / 2;
    kioskEmblem.position.set(kioskX, 3.9, kioskZ + 2.1);
    group.add(kioskBody, kioskWin, kioskEmblem);

    // Helper for spherical campus street/courtyard trees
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

    // Front South Boulevard Rectangular Hedge Planters & Trees (Images 1, 2, 5)
    for (let x = vMinX + 4; x <= hMaxX - 4; x += 14.0) {
      if (x > vMaxX - 2 && x < hMinX + 2) continue; // Keep central atrium entrance clear
      const hedge = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.95, 1.8), hedgeGreenMat);
      hedge.position.set(x, 0.475, maxZ + 6.5);
      hedge.castShadow = true;
      group.add(hedge);
      addStreetTree(x, maxZ + 4.8, 1.05);
    }

    // Two neat rows of small spherical courtyard trees between V-Block & Homi Bhabha (Images 1, 4, 5)
    for (let z = minZ + 6; z <= maxZ - 4; z += 7.5) {
      addStreetTree(vMaxX + 4.0, z, 0.65);
      addStreetTree(hMinX - 4.0, z, 0.65);
    }

    // Back/North Promenade Square Planters with Red & Yellow Ornamental Shrubs (Images 3 & 4)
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

    // 8. Underside Warm Downlights (Night Glow)
    for (let x = CANOPY_MIN_X + 20.0; x <= CANOPY_MAX_X - 20.0; x += 22.0) {
      for (let z = CANOPY_MIN_Z + 15.0; z <= CANOPY_MAX_Z - 15.0; z += 18.0) {
        const lampGeo = new THREE.SphereGeometry(0.5, 8, 8);
        const lampMat = new THREE.MeshStandardMaterial({
          color: 0xfde047,
          emissive: 0xfbbf24,
          emissiveIntensity: isNight ? 0.95 : 0.0,
        });
        const lamp = new THREE.Mesh(lampGeo, lampMat);
        lamp.position.set(x, CANOPY_BOT_Y - 0.2, z);
        group.add(lamp);
      }
    }

    return {
      group,
      windows,
      labelPos: new THREE.Vector3(CANOPY_CX, CANOPY_TOP_Y + 5.0, CANOPY_CZ),
      name: 'Academic Complex (Mega Canopy)',
      category: 'Academic',
      color: '#38bdf8',
      floors: 7,
    };
  }
}
