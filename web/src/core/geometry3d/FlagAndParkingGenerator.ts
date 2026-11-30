import * as THREE from 'three';

export interface FlagAndParkingResult {
  group: THREE.Group;
  updateFlag: (timeSeconds: number) => void;
}

let cachedFlagTexture: THREE.CanvasTexture | null = null;
let cachedFlagCheckeredCurbTexture: THREE.CanvasTexture | null = null;

function getIndianFlagTexture(): THREE.CanvasTexture {
  if (!cachedFlagTexture) {
    cachedFlagTexture = createIndianFlagTexture();
  }
  return cachedFlagTexture;
}

function getCheckeredCurbTexture(): THREE.CanvasTexture {
  if (!cachedFlagCheckeredCurbTexture) {
    cachedFlagCheckeredCurbTexture = createCheckeredCurbTexture();
  }
  return cachedFlagCheckeredCurbTexture;
}

/**
 * Generates high-resolution Indian National Flag (Tricolour + 24-spoke Ashoka Chakra) texture.
 */
function createIndianFlagTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 342;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const bandH = h / 3;
  // Saffron
  ctx.fillStyle = '#FF9933';
  ctx.fillRect(0, 0, w, bandH);
  // White
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, bandH, w, bandH);
  // India Green
  ctx.fillStyle = '#138808';
  ctx.fillRect(0, bandH * 2, w, bandH);

  // Subtle woven fabric grain
  ctx.fillStyle = 'rgba(0,0,0,0.03)';
  for (let y = 0; y < h; y += 3) {
    ctx.fillRect(0, y, w, 1);
  }

  // 24-Spoke Navy Blue Ashoka Chakra
  const cx = w / 2;
  const cy = h / 2;
  const outerR = bandH * 0.42;
  const innerR = outerR * 0.18;
  const navy = '#000080';

  ctx.strokeStyle = navy;
  ctx.fillStyle = navy;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 2.0;
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI * 2) / 24;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
    ctx.lineTo(cx + Math.cos(a) * outerR, cy + Math.sin(a) * outerR);
    ctx.stroke();

    const aMid = a + Math.PI / 24;
    ctx.beginPath();
    ctx.arc(
      cx + Math.cos(aMid) * (outerR * 0.92),
      cy + Math.sin(aMid) * (outerR * 0.92),
      2.2,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Creates dynamic high-resolution texture for black-and-white checkered road/walkway curbs
 */
function createCheckeredCurbTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const numTiles = 16;
  const tileW = w / numTiles;
  for (let i = 0; i < numTiles; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#0F172A' : '#F8FAFC';
    ctx.fillRect(i * tileW, 0, tileW, h);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.repeat.set(16, 1);
  return texture;
}

/**
 * Realistic 3D Campus Landscape Generator.
 * Authentically matches real-world panoramic photograph (media_1796062611608_85463546.jpg):
 * - Clean Elevation Layering: Turf y=0.00, Lawns y=0.02, Paths y=0.06, Curbs y=0.08..0.14
 * - Zero Z-fighting or triangulation artifacts
 * - Geometric lawn boundaries with vibrant green grass and subtle mowing tone variations
 * - Angular pedestrian pathways with crisp white concrete borders (#F8FAFC) and dark slate (#334155) centers
 * - Distinctive triangular sunken lawn planter retaining walls in dark slate/charcoal stone (#1E293B)
 * - Organic tree models (columnar garden trees & spreading shade trees with multi-sphere crowns)
 * - Slender black outdoor lamp posts evenly spaced along pathways with warm luminaires
 * - Prominent 28m tall metallic lighting mast with circular multi-directional floodlight cluster
 * - Curved campus roads with black-and-white checkered curbs (#0F172A / #FFFFFF)
 * - Partially developed construction area on the right with realistic earth mound & green safety mesh fencing
 */
export class FlagAndParkingGenerator {
  static generate(isNight: boolean): FlagAndParkingResult {
    const group = new THREE.Group();

    // Palette Constants
    const COLOR_GRASS_LIGHT = isNight ? 0x1a4329 : 0x4ade80;
    const COLOR_GRASS_MEDIUM = isNight ? 0x143822 : 0x22c55e;
    const COLOR_GRASS_DARK = isNight ? 0x0f2e1a : 0x16a34a;
    const COLOR_PATH_DARK = isNight ? 0x1e293b : 0x334155;
    const COLOR_PATH_WHITE_CURB = 0xf8fafc;
    const COLOR_SUNKEN_WALL = 0x1e293b;
    const COLOR_ASPHALT_ROAD = isNight ? 0x0f172a : 0x273244;
    const COLOR_LAMP_POLE = 0x0f172a;
    const COLOR_LAMP_GLOW = 0xfef08a;
    const COLOR_MAST_METAL = 0xe2e8f0;
    const COLOR_SOIL_BROWN = 0x8d7b68;
    const COLOR_SAFETY_GREEN = 0x10b981;

    const grassLightMat = new THREE.MeshStandardMaterial({
      color: COLOR_GRASS_LIGHT,
      roughness: 0.9,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const grassMediumMat = new THREE.MeshStandardMaterial({
      color: COLOR_GRASS_MEDIUM,
      roughness: 0.88,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const grassDarkMat = new THREE.MeshStandardMaterial({
      color: COLOR_GRASS_DARK,
      roughness: 0.85,
      metalness: 0.02,
    });

    const pathDarkMat = new THREE.MeshStandardMaterial({
      color: COLOR_PATH_DARK,
      roughness: 0.82,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const pathWhiteCurbMat = new THREE.MeshStandardMaterial({
      color: COLOR_PATH_WHITE_CURB,
      roughness: 0.5,
      metalness: 0.05,
    });
    const sunkenWallMat = new THREE.MeshStandardMaterial({
      color: COLOR_SUNKEN_WALL,
      roughness: 0.7,
      metalness: 0.2,
    });

    const roadMat = new THREE.MeshStandardMaterial({
      color: COLOR_ASPHALT_ROAD,
      roughness: 0.85,
      metalness: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const checkeredCurbTex = getCheckeredCurbTexture();
    const checkeredCurbMat = new THREE.MeshStandardMaterial({
      map: checkeredCurbTex,
      roughness: 0.65,
    });

    const lampPoleMat = new THREE.MeshStandardMaterial({
      color: COLOR_LAMP_POLE,
      roughness: 0.45,
      metalness: 0.6,
    });
    const lampGlowMat = new THREE.MeshStandardMaterial({
      color: COLOR_LAMP_GLOW,
      emissive: isNight ? COLOR_LAMP_GLOW : 0x000000,
      emissiveIntensity: isNight ? 1.0 : 0.0,
    });

    const mastMat = new THREE.MeshStandardMaterial({
      color: COLOR_MAST_METAL,
      roughness: 0.25,
      metalness: 0.85,
    });

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a3825, roughness: 0.9 });
    const foliageMat1 = new THREE.MeshStandardMaterial({
      color: isNight ? 0x14532d : 0x15803d,
      roughness: 0.85,
    });
    const foliageMat2 = new THREE.MeshStandardMaterial({
      color: isNight ? 0x166534 : 0x16a34a,
      roughness: 0.85,
    });
    const foliageLimeMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x1e3a1f : 0x4ade80,
      roughness: 0.85,
    });

    // Helper: Add ornamental tree (conical / tiered manicured foliage)
    const addOrnamentalTree = (x: number, z: number, scale = 1.0) => {
      const treeGroup = new THREE.Group();
      const trunkH = 1.8 * scale;
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12 * scale, 0.18 * scale, trunkH, 8),
        trunkMat
      );
      trunk.position.set(0, trunkH / 2, 0);

      // Two-tier conical foliage for realistic architectural look
      const tier1 = new THREE.Mesh(
        new THREE.ConeGeometry(1.4 * scale, 2.2 * scale, 8),
        foliageMat1
      );
      tier1.position.set(0, trunkH + 0.8 * scale, 0);

      const tier2 = new THREE.Mesh(
        new THREE.ConeGeometry(1.0 * scale, 1.8 * scale, 8),
        foliageMat2
      );
      tier2.position.set(0, trunkH + 1.8 * scale, 0);

      treeGroup.add(trunk, tier1, tier2);
      treeGroup.position.set(x, 0, z);
      treeGroup.rotation.y = Math.sin(x * 3.7 + z) * Math.PI;
      group.add(treeGroup);
    };

    // Helper: Add spreading shade tree (organic multi-sphere canopy)
    const addShadeTree = (x: number, z: number, scale = 1.3) => {
      const treeGroup = new THREE.Group();
      const trunkH = 2.6 * scale;
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24 * scale, 0.36 * scale, trunkH, 8),
        trunkMat
      );
      trunk.position.set(0, trunkH / 2, 0);
      treeGroup.add(trunk);

      // Organic cluster of foliage spheres with varied offsets
      const crownCenters: [number, number, number, number][] = [
        [0, trunkH + 1.8 * scale, 0, 2.2 * scale],
        [0.8 * scale, trunkH + 2.4 * scale, 0.5 * scale, 1.8 * scale],
        [-0.7 * scale, trunkH + 2.2 * scale, -0.6 * scale, 1.9 * scale],
        [0.2 * scale, trunkH + 3.0 * scale, -0.4 * scale, 1.5 * scale],
      ];

      for (let i = 0; i < crownCenters.length; i++) {
        const [cx, cy, cz, cr] = crownCenters[i];
        const sphere = new THREE.Mesh(
          new THREE.DodecahedronGeometry(cr, 1),
          i % 2 === 0 ? foliageMat1 : foliageMat2
        );
        sphere.position.set(cx, cy, cz);
        treeGroup.add(sphere);
      }

      treeGroup.position.set(x, 0, z);
      treeGroup.rotation.y = Math.cos(x * 2.1 + z * 1.5) * Math.PI;
      group.add(treeGroup);
    };

    // Helper: Add low trimmed hedge row
    const addHedgeRow = (x1: number, z1: number, x2: number, z2: number, width = 0.7, height = 0.65) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.2) return;
      const angle = Math.atan2(dz, dx);

      const hedgeMesh = new THREE.Mesh(
        new THREE.BoxGeometry(len, height, width),
        foliageLimeMat
      );
      hedgeMesh.position.set((x1 + x2) / 2, height / 2 + 0.02, (z1 + z2) / 2);
      hedgeMesh.rotation.y = -angle;
      hedgeMesh.castShadow = true;
      group.add(hedgeMesh);
    };

    // Helper: Slender black outdoor lamp post with horizontal luminaire
    const addLampPost = (x: number, z: number) => {
      const poleH = 4.8;
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.09, poleH, 8),
        lampPoleMat
      );
      pole.position.set(x, poleH / 2, z);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.12), lampPoleMat);
      arm.position.set(x + 0.35, poleH - 0.1, z);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.2), lampGlowMat);
      head.position.set(x + 0.55, poleH - 0.16, z);

      group.add(pole, arm, head);
    };

    // Helper: Angular Pedestrian Pathway with Crisp White Concrete Borders on both sides
    const addPathWithWhiteBorders = (
      x1: number,
      z1: number,
      x2: number,
      z2: number,
      totalWidth = 3.6
    ) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.2) return;
      const angle = Math.atan2(dz, dx);

      const curbW = 0.28;
      const centerW = totalWidth - curbW * 2;
      const elev = 0.06;

      // Center Dark Asphalt/Slate Pavement
      const centerMesh = new THREE.Mesh(
        new THREE.BoxGeometry(len, 0.04, centerW),
        pathDarkMat
      );
      centerMesh.position.set((x1 + x2) / 2, elev, (z1 + z2) / 2);
      centerMesh.rotation.y = -angle;
      centerMesh.receiveShadow = true;

      // Left White Concrete Border Curb
      const perpAngle = angle + Math.PI / 2;
      const offsetDist = totalWidth / 2 - curbW / 2;

      const leftCurb = new THREE.Mesh(
        new THREE.BoxGeometry(len, 0.08, curbW),
        pathWhiteCurbMat
      );
      leftCurb.position.set(
        (x1 + x2) / 2 + Math.cos(perpAngle) * offsetDist,
        elev + 0.02,
        (z1 + z2) / 2 + Math.sin(perpAngle) * offsetDist
      );
      leftCurb.rotation.y = -angle;
      leftCurb.receiveShadow = true;

      // Right White Concrete Border Curb
      const rightCurb = new THREE.Mesh(
        new THREE.BoxGeometry(len, 0.08, curbW),
        pathWhiteCurbMat
      );
      rightCurb.position.set(
        (x1 + x2) / 2 - Math.cos(perpAngle) * offsetDist,
        elev + 0.02,
        (z1 + z2) / 2 - Math.sin(perpAngle) * offsetDist
      );
      rightCurb.rotation.y = -angle;
      rightCurb.receiveShadow = true;

      group.add(centerMesh, leftCurb, rightCurb);
    };

    // =========================================================================
    // 1. GEOMETRIC LAWNS & ELEVATION (Elevation y = 0.02, above base turf)
    // =========================================================================
    const lawnElev = 0.02;

    const mainLawn = new THREE.Mesh(new THREE.PlaneGeometry(240.0, 160.0), grassLightMat);
    mainLawn.rotation.x = -Math.PI / 2;
    mainLawn.position.set(-80.0, lawnElev, 405.0);
    mainLawn.receiveShadow = true;
    group.add(mainLawn);

    // Mowing pattern stripe variations
    for (let lx = -180.0; lx <= 10.0; lx += 24.0) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(12.0, 150.0), grassMediumMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(lx, lawnElev + 0.002, 405.0);
      stripe.receiveShadow = true;
      group.add(stripe);
    }

    // =========================================================================
    // 2. GEOMETRIC ANGULAR PEDESTRIAN PATHWAYS (Elevation y = 0.06)
    // =========================================================================
    addPathWithWhiteBorders(-5.0, 450.0, -112.0, 355.0, 3.8);
    addPathWithWhiteBorders(-175.0, 448.0, -35.0, 362.0, 3.2);
    addPathWithWhiteBorders(-55.0, 455.0, -55.0, 355.0, 2.8);
    addPathWithWhiteBorders(-145.0, 405.0, 5.0, 405.0, 3.0);
    addPathWithWhiteBorders(-105.0, 450.0, -15.0, 450.0, 3.2);
    addPathWithWhiteBorders(-120.0, 365.0, 15.0, 365.0, 3.2);
    addPathWithWhiteBorders(-190.0, 460.0, 25.0, 460.0, 4.0);

    // =========================================================================
    // 3. DISTINCTIVE TRIANGULAR SUNKEN RETAINING WALLS (From Photograph)
    // =========================================================================
    const createTriangularSunkenGarden = (p1: [number, number], p2: [number, number], p3: [number, number]) => {
      const wallH = 0.85;
      const wallThick = 0.45;

      const addWallSeg = (ptA: [number, number], ptB: [number, number]) => {
        const dx = ptB[0] - ptA[0];
        const dz = ptB[1] - ptA[1];
        const len = Math.hypot(dx, dz);
        const ang = Math.atan2(dz, dx);

        const wallMesh = new THREE.Mesh(
          new THREE.BoxGeometry(len, wallH, wallThick),
          sunkenWallMat
        );
        wallMesh.position.set((ptA[0] + ptB[0]) / 2, wallH / 2 + 0.02, (ptA[1] + ptB[1]) / 2);
        wallMesh.rotation.y = -ang;
        wallMesh.castShadow = true;
        group.add(wallMesh);
      };

      addWallSeg(p1, p2);
      addWallSeg(p2, p3);
      addWallSeg(p3, p1);

      // Sunken grass center
      const cx = (p1[0] + p2[0] + p3[0]) / 3;
      const cz = (p1[1] + p2[1] + p3[1]) / 3;
      const sunkenLawn = new THREE.Mesh(new THREE.CircleGeometry(4.5, 6), grassDarkMat);
      sunkenLawn.rotation.x = -Math.PI / 2;
      sunkenLawn.position.set(cx, 0.04, cz);
      group.add(sunkenLawn);
    };

    createTriangularSunkenGarden([-42.0, 418.0], [-26.0, 418.0], [-34.0, 432.0]);
    createTriangularSunkenGarden([-78.0, 396.0], [-62.0, 396.0], [-70.0, 410.0]);
    createTriangularSunkenGarden([-115.0, 420.0], [-98.0, 420.0], [-106.0, 435.0]);

    // =========================================================================
    // 4. TRIMMED HEDGES & ORGANIC TREES
    // =========================================================================
    addHedgeRow(-185.0, 458.0, 20.0, 458.0, 0.65, 0.6);
    addHedgeRow(-105.0, 448.0, -18.0, 448.0, 0.6, 0.55);

    // Rows of ornamental trees along garden paths
    for (let tx = -180.0; tx <= 15.0; tx += 12.0) {
      addOrnamentalTree(tx, 456.0, 0.95);
    }
    for (let tx = -100.0; tx <= -20.0; tx += 14.0) {
      addOrnamentalTree(tx, 446.0, 0.85);
    }
    for (let tz = 370.0; tz <= 445.0; tz += 15.0) {
      addOrnamentalTree(-58.0, tz, 0.9);
      addOrnamentalTree(-142.0, tz, 0.9);
    }

    // =========================================================================
    // 5. SLENDER BLACK OUTDOOR LAMP POSTS
    // =========================================================================
    for (let lx = -180.0; lx <= 15.0; lx += 18.0) {
      addLampPost(lx, 462.5);
    }
    for (let lx = -100.0; lx <= -20.0; lx += 20.0) {
      addLampPost(lx, 447.5);
    }
    for (let lz = 375.0; lz <= 445.0; lz += 22.0) {
      addLampPost(-52.0, lz);
      addLampPost(-115.0, lz);
    }

    // =========================================================================
    // 6. PROMINENT 28M METALLIC HIGH-MAST LIGHTING TOWER (Right Side)
    // =========================================================================
    const mastX = 32.0;
    const mastZ = 380.0;
    const mastHeight = 28.0;

    const mastBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.6, 1.8, 0.9, 8),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 })
    );
    mastBase.position.set(mastX, 0.45, mastZ);
    group.add(mastBase);

    const mastPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.65, mastHeight, 16),
      mastMat
    );
    mastPole.position.set(mastX, mastHeight / 2 + 0.9, mastZ);
    mastPole.castShadow = true;
    group.add(mastPole);

    const ringRadius = 1.35;
    const ringY = mastHeight + 0.8;
    const lightRing = new THREE.Mesh(
      new THREE.TorusGeometry(ringRadius, 0.08, 8, 24),
      mastMat
    );
    lightRing.rotation.x = Math.PI / 2;
    lightRing.position.set(mastX, ringY, mastZ);
    group.add(lightRing);

    const floodlightGeo = new THREE.BoxGeometry(0.35, 0.22, 0.35);
    const floodlightMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: isNight ? 0xfffbeb : 0x000000,
      emissiveIntensity: isNight ? 1.5 : 0.0,
    });
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI * 2) / 8;
      const fl = new THREE.Mesh(floodlightGeo, floodlightMat);
      fl.position.set(
        mastX + Math.cos(angle) * ringRadius,
        ringY,
        mastZ + Math.sin(angle) * ringRadius
      );
      fl.rotation.y = -angle;
      group.add(fl);
    }

    const finial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.12, 2.2, 8),
      mastMat
    );
    finial.position.set(mastX, ringY + 1.2, mastZ);
    group.add(finial);

    if (isNight) {
      const mastLight = new THREE.PointLight(0xfffbeb, 3.5, 90);
      mastLight.position.set(mastX, ringY - 0.5, mastZ);
      group.add(mastLight);
    }

    // =========================================================================
    // 7. REALISTIC CONSTRUCTION AREA (Right Foreground)
    // =========================================================================
    const soilMat = new THREE.MeshStandardMaterial({
      color: COLOR_SOIL_BROWN,
      roughness: 0.95,
      metalness: 0.02,
    });
    const moundGeo = new THREE.ConeGeometry(24.0, 3.2, 16);
    moundGeo.scale(1.2, 1, 0.8);
    const moundMesh = new THREE.Mesh(moundGeo, soilMat);
    moundMesh.position.set(48.0, 1.2, 458.0);
    moundMesh.receiveShadow = true;
    group.add(moundMesh);

    // Stacks of precast concrete kerbs
    const blockMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.8 });
    for (let bx = 28.0; bx <= 42.0; bx += 4.5) {
      const blockStack = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 1.6), blockMat);
      blockStack.position.set(bx, 0.65, 445.0);
      group.add(blockStack);
    }

    // Temporary Emerald-Green Mesh Safety Barrier Fencing
    const fenceMat = new THREE.MeshStandardMaterial({
      color: COLOR_SAFETY_GREEN,
      roughness: 0.8,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    });
    const fenceH = 1.6;

    const fencePts: [number, number][] = [
      [22.0, 442.0],
      [32.0, 444.0],
      [55.0, 450.0],
      [72.0, 460.0],
    ];
    for (let i = 0; i < fencePts.length - 1; i++) {
      const [x1, z1] = fencePts[i];
      const [x2, z2] = fencePts[i + 1];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const angle = Math.atan2(dz, dx);

      const fMesh = new THREE.Mesh(new THREE.PlaneGeometry(len, fenceH), fenceMat);
      fMesh.position.set((x1 + x2) / 2, fenceH / 2 + 0.04, (z1 + z2) / 2);
      fMesh.rotation.y = -angle;
      group.add(fMesh);

      const stake = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, fenceH + 0.3, 6),
        lampPoleMat
      );
      stake.position.set(x1, (fenceH + 0.3) / 2, z1);
      group.add(stake);
    }

    // =========================================================================
    // 8. FOREGROUND CURVED ROAD & CHECKERED CURBS (Elevation y = 0.04)
    // =========================================================================
    const foreRoadW = 220.0;
    const foreRoadD = 12.0;
    const foreRoad = new THREE.Mesh(new THREE.PlaneGeometry(foreRoadW, foreRoadD), roadMat);
    foreRoad.position.set(-80.0, 0.04, 472.0);
    foreRoad.rotation.x = -Math.PI / 2;
    foreRoad.receiveShadow = true;
    group.add(foreRoad);

    const curbGeo = new THREE.BoxGeometry(foreRoadW, 0.22, 0.4);
    const curbMesh = new THREE.Mesh(curbGeo, checkeredCurbMat);
    curbMesh.position.set(-80.0, 0.11, 465.8);
    curbMesh.receiveShadow = true;
    group.add(curbMesh);

    // =========================================================================
    // 9. BACKGROUND PERIMETER SHADE TREES
    // =========================================================================
    for (let px = -220.0; px <= 80.0; px += 20.0) {
      addShadeTree(px, 335.0, 1.35);
      addShadeTree(px + 10.0, 322.0, 1.5);
    }
    for (let pz = 330.0; pz <= 460.0; pz += 24.0) {
      addShadeTree(-215.0, pz, 1.4);
    }

    // =========================================================================
    // 10. CLEAN CENTRAL PLAZA & 32M FLAGPOLE (Point 8: Clean concentric structure)
    // =========================================================================
    const flagX = -66.0;
    const flagZ = 376.0;

    // Concentric stepped granite podium without overlapping surfaces
    const graniteStepMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.65,
      metalness: 0.1,
    });
    const darkPodiumMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.6,
      metalness: 0.2,
    });

    const step1 = new THREE.Mesh(
      new THREE.CylinderGeometry(9.2, 9.6, 0.35, 32),
      graniteStepMat
    );
    step1.position.set(flagX, 0.175, flagZ);

    const step2 = new THREE.Mesh(
      new THREE.CylinderGeometry(6.6, 7.0, 0.35, 32),
      darkPodiumMat
    );
    step2.position.set(flagX, 0.525, flagZ);

    const step3 = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 4.5, 0.35, 32),
      graniteStepMat
    );
    step3.position.set(flagX, 0.875, flagZ);

    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.6, 2.0, 1.2, 16),
      darkPodiumMat
    );
    plinth.position.set(flagX, 1.65, flagZ);
    group.add(step1, step2, step3, plinth);

    // 32m Stainless-Steel Flagpole
    const poleHeight = 32.0;
    const flagPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.34, poleHeight, 16),
      mastMat
    );
    flagPole.position.set(flagX, 2.25 + poleHeight / 2, flagZ);
    flagPole.castShadow = true;

    const flagFinial = new THREE.Mesh(
      new THREE.SphereGeometry(0.40, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.85 })
    );
    flagFinial.position.set(flagX, 2.25 + poleHeight + 0.35, flagZ);
    group.add(flagPole, flagFinial);

    // Realistic Movable Indian National Flag (Tricolour)
    const flagW = 11.4;
    const flagH = 7.6;
    const flagGeo = new THREE.PlaneGeometry(flagW, flagH, 36, 18);
    flagGeo.translate(flagW / 2 + 0.22, 0, 0);
    const posAttr = flagGeo.attributes.position as THREE.BufferAttribute;
    const basePositions = new Float32Array(posAttr.array.length);
    basePositions.set(posAttr.array);

    const flagTex = getIndianFlagTexture();
    const flagMat = new THREE.MeshStandardMaterial({
      map: flagTex,
      side: THREE.DoubleSide,
      roughness: 0.65,
      metalness: 0.05,
      emissive: isNight ? 0x334155 : 0x111111,
      emissiveIntensity: isNight ? 0.35 : 0.08,
    });
    const flagMesh = new THREE.Mesh(flagGeo, flagMat);
    flagMesh.castShadow = true;

    const flagPivot = new THREE.Group();
    flagPivot.position.set(flagX, 2.25 + poleHeight - flagH / 2 - 0.35, flagZ);
    const baseWindYaw = -Math.PI * 0.72;
    flagPivot.rotation.y = baseWindYaw;
    flagPivot.add(flagMesh);
    group.add(flagPivot);

    const updateFlag = (timeSeconds: number) => {
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < posAttr.count; i++) {
        const idx = i * 3;
        const bx = basePositions[idx];
        const by = basePositions[idx + 1];
        const u = Math.max(0, (bx - 0.22) / flagW);
        const env = Math.pow(u, 1.15);

        const wave1 = Math.sin(u * 4.8 - timeSeconds * 4.4) * 0.85;
        const wave2 = Math.sin(u * 9.5 - timeSeconds * 7.2 + by * 0.42) * 0.28;
        const sag = -0.35 * env * (0.5 + 0.5 * Math.cos(u * 3.0 - timeSeconds * 2.4));

        arr[idx] = bx;
        arr[idx + 1] = by + sag;
        arr[idx + 2] = env * (wave1 + wave2);
      }
      posAttr.needsUpdate = true;
      flagGeo.computeVertexNormals();

      flagPivot.rotation.y =
        baseWindYaw + Math.sin(timeSeconds * 0.42) * 0.25 + Math.cos(timeSeconds * 0.19) * 0.14;
    };

    return { group, updateFlag };
  }
}
