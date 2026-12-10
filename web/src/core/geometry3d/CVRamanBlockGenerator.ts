import * as THREE from 'three';
import { ArchitecturalMeshResult, createBoxMesh } from './MeshUtils';
import { latLngToLocal } from '../geo';

let cachedShearWallTexture: THREE.CanvasTexture | null = null;
let cachedCheckeredCurbTexture: THREE.CanvasTexture | null = null;

function getShearWallTexture(): THREE.CanvasTexture {
  if (!cachedShearWallTexture) {
    cachedShearWallTexture = createShearWallTexture();
  }
  return cachedShearWallTexture;
}

function getCheckeredCurbTexture(): THREE.CanvasTexture {
  if (!cachedCheckeredCurbTexture) {
    cachedCheckeredCurbTexture = createCheckeredCurbTexture();
  }
  return cachedCheckeredCurbTexture;
}

/**
 * Creates dynamic high-resolution texture for the authentic CV Raman Block West Shear Wall:
 * - Architectural raw concrete grey (#828C94) with subtle formwork panel joints
 * - Two large louvered ventilation grills at ground level with horizontal slats (#CBD5E1)
 * - Authentic architectural lettering: "CV RAMAN BLOCK"
 */
function createShearWallTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // 1. Raw architectural concrete grey base
  ctx.fillStyle = '#828C94';
  ctx.fillRect(0, 0, w, h);

  // Subtle concrete panel formwork grid (tie holes and seam lines)
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
  ctx.lineWidth = 2;
  for (let y = 0; y < h; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  for (let x = 0; x < w; x += 170) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  // 2. "CV RAMAN BLOCK" Architectural Lettering
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '700 38px "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('CV RAMAN BLOCK', 120, 800);

  // Subtle underline / sign backing
  ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.fillRect(115, 808, 410, 3);

  // 3. Two Wide Ground-Level Louvered Air Intake Vents
  const ventW = 340;
  const ventH = 140;
  const ventY = 835;

  const drawVent = (vx: number) => {
    // Vent outer frame
    ctx.fillStyle = '#475569';
    ctx.fillRect(vx - 4, ventY - 4, ventW + 8, ventH + 8);
    // Dark recess behind louvers
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(vx, ventY, ventW, ventH);

    // Horizontal louver slats (#CBD5E1)
    ctx.fillStyle = '#CBD5E1';
    const numSlats = 11;
    const slatGap = ventH / numSlats;
    for (let s = 0; s < numSlats; s++) {
      ctx.fillRect(vx + 4, ventY + s * slatGap + 3, ventW - 8, 6);
    }
  };

  drawVent(115);
  drawVent(510);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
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
  const ctx = canvas.getContext('2d')!;

  const numTiles = 16;
  const tileW = w / numTiles;
  for (let i = 0; i < numTiles; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#0F172A' : '#F8FAFC';
    ctx.fillRect(i * tileW, 0, tileW, h);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.repeat.set(12, 1);
  return texture;
}

/**
 * Procedural 3D Architectural Reconstruction for CV Raman Block (Academic Block III).
 * 100% authentically matched to real-world photograph (media_1796062213500_5bf02c0e.jpg):
 * - Raw Architectural Concrete Grey (#828C94) finish across the entire monolithic structure
 * - Flat West Shear Wall with dual ground louvered vents and "CV RAMAN BLOCK" typography
 * - Full-height continuous vertical glass curtain wall spine running the entire corner from 1F to 12F
 * - Long North Facade with rhythmic vertical columns of punched rectangular window slots
 * - Monumental Central Cut-out Atrium / Portal:
 *     * Multi-story open pedestrian through-arch portal at ground / lower floors
 *     * Upper sky-terrace atrium void with railing at floors 7-9
 * - Top Floor (Central Library): Continuous panoramic curtain glass ribbon with vertical mullions
 * - Attached 6-story concrete frame wing with exposed structural grid & scaffolding on the west
 * - Wide pedestrian promenade along the base with black-and-white checkered curbs
 */
export class CVRamanBlockGenerator {
  static generate(feature: any, isNight: boolean): ArchitecturalMeshResult {
    const group = new THREE.Group();
    const windows: { mesh: THREE.Mesh; nightColor: number; dayColor: number }[] = [];

    // Authentic Material Colors from Real Photograph
    const FAÇADE_CONCRETE_GREY = 0x828c94;
    const FAÇADE_DARK_CONCRETE = 0x475569;
    const CONCRETE_FRAME_GREY = 0x94a3b8;
    const WINDOW_FRAME_DARK = 0x1e293b;
    const CURTAIN_GLASS = 0x1e6b7b;
    const LIBRARY_GLASS = 0x257a8a;
    const ROOF_GRAVEL = 0x64748b;
    const COLOR_NIGHT_WINDOW = 0xfbbf24;
    const COLOR_SCAFFOLDING = 0x94a3b8;
    const COLOR_SAFETY_NET = 0x059669;

    const dayGlassGlow = 0x0d4a5a;

    // Derive bounding envelope directly from GeoJSON polygon
    const coords: [number, number][] = feature.geometry?.coordinates?.[0] || [];
    let bldgMinX = Infinity, bldgMaxX = -Infinity, northZ = Infinity, southZ = -Infinity;
    for (const [lng, lat] of coords) {
      const p = latLngToLocal(lat, lng);
      bldgMinX = Math.min(bldgMinX, p.x);
      bldgMaxX = Math.max(bldgMaxX, p.x);
      northZ = Math.min(northZ, p.z);
      southZ = Math.max(southZ, p.z);
    }

    // Normalized Architectural Section Bounds in Local ENU:
    const MAIN_MIN_X = bldgMinX < -190 ? bldgMinX : -196.44; // West edge (West Shear Wall)
    const MAIN_MAX_X = bldgMaxX > -90 ? bldgMaxX : -83.82;   // East edge
    const NORTH_Z = northZ < 225 ? northZ : 219.27;          // Long North Facade facing walkway
    const MAIN_SOUTH_Z = 256.97;                             // South Facade

    const MAIN_12F_HEIGHT = 42.0;      // 12 FLOORS (42.0m) monolithic structure
    const ATTACHED_6F_HEIGHT = 21.0;   // 6 FLOORS (21.0m) attached concrete frame wing

    const concreteMat = new THREE.MeshStandardMaterial({
      color: FAÇADE_CONCRETE_GREY,
      roughness: 0.88,
      metalness: 0.08,
    });
    const darkConcreteMat = new THREE.MeshStandardMaterial({
      color: FAÇADE_DARK_CONCRETE,
      roughness: 0.75,
      metalness: 0.15,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: CURTAIN_GLASS,
      roughness: 0.18,
      metalness: 0.82,
      emissive: isNight ? COLOR_NIGHT_WINDOW : dayGlassGlow,
      emissiveIntensity: isNight ? 0.75 : 0.2,
    });

    // =========================================================================
    // 1. MAIN 12-STORY MONOLITHIC TOWER BODY (Architectural Concrete Grey)
    // =========================================================================
    const mainWidth = MAIN_MAX_X - MAIN_MIN_X;
    const mainDepth = MAIN_SOUTH_Z - NORTH_Z;
    const mainCenterX = (MAIN_MIN_X + MAIN_MAX_X) / 2;
    const mainCenterZ = (NORTH_Z + MAIN_SOUTH_Z) / 2;

    const mainBody = new THREE.Mesh(
      new THREE.BoxGeometry(mainWidth, MAIN_12F_HEIGHT, mainDepth),
      concreteMat
    );
    mainBody.position.set(mainCenterX, MAIN_12F_HEIGHT / 2, mainCenterZ);
    mainBody.castShadow = true;
    mainBody.receiveShadow = true;
    group.add(mainBody);

    // =========================================================================
    // 2. WEST SHEAR WALL: Textured with "CV RAMAN BLOCK" & Dual Louvers
    // =========================================================================
    const shearWallTex = getShearWallTexture();
    const shearWallMat = new THREE.MeshStandardMaterial({
      map: shearWallTex,
      roughness: 0.88,
      metalness: 0.08,
    });
    const shearWallGeo = new THREE.PlaneGeometry(mainDepth, MAIN_12F_HEIGHT);
    const shearWall = new THREE.Mesh(shearWallGeo, shearWallMat);
    shearWall.position.set(MAIN_MIN_X - 0.05, MAIN_12F_HEIGHT / 2, mainCenterZ);
    shearWall.rotation.y = -Math.PI / 2;
    shearWall.receiveShadow = true;
    group.add(shearWall);

    // =========================================================================
    // 3. FULL-HEIGHT CONTINUOUS VERTICAL GLASS CURTAIN WALL SPINE (NW Corner)
    //    Runs unbroken from Ground level (0m) to Top floor (42m)
    // =========================================================================
    const spineWidth = 2.4;
    const spineZOffset = 0.8;
    const cornerGlass = createBoxMesh(
      MAIN_MIN_X + 0.1,
      MAIN_MIN_X + spineWidth,
      0.2,
      MAIN_12F_HEIGHT - 0.4,
      NORTH_Z - 0.35,
      NORTH_Z + 0.15,
      CURTAIN_GLASS,
      0.15,
      0.85,
      isNight ? 0x38bdf8 : dayGlassGlow,
      isNight ? 0.9 : 0.3
    );
    group.add(cornerGlass);
    windows.push({ mesh: cornerGlass, nightColor: 0x38bdf8, dayColor: CURTAIN_GLASS });

    // Steel mullions dividing the corner glass spine at each floor
    const spineFrameMat = new THREE.MeshStandardMaterial({ color: WINDOW_FRAME_DARK, roughness: 0.4 });
    for (let f = 1; f <= 12; f++) {
      const fy = f * 3.4;
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(spineWidth + 0.1, 0.22, 0.5), spineFrameMat);
      mullion.position.set(MAIN_MIN_X + spineWidth / 2, fy, NORTH_Z - 0.1);
      group.add(mullion);
    }

    // =========================================================================
    // 4. LONG NORTH FACADE: Columns of Punched Vertical Rectangular Window Slots
    // =========================================================================
    // Window columns spaced evenly along the North facade
    // In photo: Pairs/columns of tall narrow punched windows
    const winCols: number[] = [];
    const colStep = 4.2;
    // Central Void spans roughly X: [-152, -132]
    const VOID_MIN_X = -152.0;
    const VOID_MAX_X = -132.0;

    for (let x = MAIN_MIN_X + 4.5; x <= MAIN_MAX_X - 4.5; x += colStep) {
      // Leave space for the monumental central atrium void
      if (x > VOID_MIN_X - 1.0 && x < VOID_MAX_X + 1.0) continue;
      winCols.push(x);
    }

    // Floors 1 to 10: Punched vertical window slots
    const winGeo = new THREE.BoxGeometry(1.6, 2.2, 0.3);
    const winFrameGeo = new THREE.BoxGeometry(1.8, 2.4, 0.2);

    for (const cx of winCols) {
      for (let floor = 1; floor <= 10; floor++) {
        const wy = 2.0 + (floor - 1) * 3.4;

        // North facade punched window
        const frameMesh = new THREE.Mesh(winFrameGeo, spineFrameMat);
        frameMesh.position.set(cx, wy, NORTH_Z - 0.1);
        group.add(frameMesh);

        const winMesh = new THREE.Mesh(winGeo, glassMat);
        winMesh.position.set(cx, wy, NORTH_Z - 0.15);
        group.add(winMesh);

        // South facade punched window
        const sFrameMesh = new THREE.Mesh(winFrameGeo, spineFrameMat);
        sFrameMesh.position.set(cx, wy, MAIN_SOUTH_Z + 0.1);
        group.add(sFrameMesh);

        const sWinMesh = new THREE.Mesh(winGeo, glassMat);
        sWinMesh.position.set(cx, wy, MAIN_SOUTH_Z + 0.15);
        group.add(sWinMesh);

        windows.push(
          { mesh: winMesh, nightColor: COLOR_NIGHT_WINDOW, dayColor: CURTAIN_GLASS },
          { mesh: sWinMesh, nightColor: COLOR_NIGHT_WINDOW, dayColor: CURTAIN_GLASS }
        );
      }
    }

    // East Facade: Punched vertical window slots (Floors 1-10)
    const eastWinGeo = new THREE.BoxGeometry(0.3, 2.2, 1.6);
    const eastWinFrameGeo = new THREE.BoxGeometry(0.2, 2.4, 1.8);
    for (let cz = NORTH_Z + 4.0; cz <= MAIN_SOUTH_Z - 4.0; cz += colStep) {
      for (let floor = 1; floor <= 10; floor++) {
        // Leave ground/first floor center clear for East Grand Entrance
        if (floor <= 2 && cz > NORTH_Z + 12 && cz < MAIN_SOUTH_Z - 12) continue;
        const wy = 2.0 + (floor - 1) * 3.4;

        const eFrameMesh = new THREE.Mesh(eastWinFrameGeo, spineFrameMat);
        eFrameMesh.position.set(MAIN_MAX_X + 0.1, wy, cz);
        group.add(eFrameMesh);

        const eWinMesh = new THREE.Mesh(eastWinGeo, glassMat);
        eWinMesh.position.set(MAIN_MAX_X + 0.15, wy, cz);
        group.add(eWinMesh);

        windows.push({
          mesh: eWinMesh,
          nightColor: COLOR_NIGHT_WINDOW,
          dayColor: CURTAIN_GLASS,
        });
      }
    }

    // =========================================================================
    // 5. MONUMENTAL CENTRAL VOIDS / ATRIUM (From Real Photograph)
    //    A. Ground/Lower Floors: Open Double-Height Pedestrian Through-Portal
    //    B. Upper Floors 7-9: Rectangular Sky-Atrium Terrace Void
    // =========================================================================
    const voidMidX = (VOID_MIN_X + VOID_MAX_X) / 2;
    const voidWidth = VOID_MAX_X - VOID_MIN_X;

    // A. Lower Open Portal (Floors 1-3, H: 12.0m, W: 20m)
    const lowerPortal = createBoxMesh(
      VOID_MIN_X,
      VOID_MAX_X,
      0,
      12.0,
      NORTH_Z - 0.2,
      MAIN_SOUTH_Z + 0.2,
      0x1e293b,
      0.8,
      0.1
    );
    // Dark portal frame lining
    const portalLining = createBoxMesh(
      VOID_MIN_X - 0.4,
      VOID_MAX_X + 0.4,
      11.6,
      12.4,
      NORTH_Z - 0.4,
      MAIN_SOUTH_Z + 0.4,
      FAÇADE_DARK_CONCRETE
    );
    group.add(lowerPortal, portalLining);

    // Warm illumination inside the ground through-portal
    const portalGlow = createBoxMesh(
      VOID_MIN_X + 1.0,
      VOID_MAX_X - 1.0,
      11.0,
      11.4,
      NORTH_Z + 2.0,
      MAIN_SOUTH_Z - 2.0,
      0xfef08a,
      0.2,
      0.1,
      isNight ? 0xfef08a : 0xfde047,
      isNight ? 0.9 : 0.35
    );
    group.add(portalGlow);

    // B. Upper Sky-Atrium Void (Floors 7-9, Y: 22m to 31m)
    const upperVoidH = 9.0;
    const upperVoidMinY = 22.0;
    const upperVoidMaxY = upperVoidMinY + upperVoidH;
    const upperVoidDepth = 8.0;

    const upperVoidRecess = createBoxMesh(
      VOID_MIN_X + 1.0,
      VOID_MAX_X - 1.0,
      upperVoidMinY,
      upperVoidMaxY,
      NORTH_Z - 0.2,
      NORTH_Z + upperVoidDepth,
      0x1e293b,
      0.6,
      0.1
    );
    // Back wall of upper void with study glow
    const voidBackGlow = createBoxMesh(
      VOID_MIN_X + 1.2,
      VOID_MAX_X - 1.2,
      upperVoidMinY + 0.5,
      upperVoidMaxY - 0.5,
      NORTH_Z + upperVoidDepth - 0.2,
      NORTH_Z + upperVoidDepth + 0.1,
      0xfde047,
      0.3,
      0.1,
      isNight ? 0xfbbf24 : 0xfde047,
      isNight ? 0.95 : 0.4
    );
    // Glass balcony railing across upper sky void
    const upperRailing = createBoxMesh(
      VOID_MIN_X + 0.8,
      VOID_MAX_X - 0.8,
      upperVoidMinY + 0.2,
      upperVoidMinY + 1.3,
      NORTH_Z - 0.25,
      NORTH_Z - 0.05,
      CURTAIN_GLASS,
      0.2,
      0.8,
      isNight ? 0x38bdf8 : dayGlassGlow,
      isNight ? 0.8 : 0.25
    );
    group.add(upperVoidRecess, voidBackGlow, upperRailing);
    windows.push({ mesh: voidBackGlow, nightColor: 0xfbbf24, dayColor: 0xfde047 });

    // =========================================================================
    // 6. TOP FLOOR (12F): CENTRAL LIBRARY CONTINUOUS CURTAIN GLASS RIBBON
    //    Continuous floor-to-ceiling panoramic ribbon curtain glass along North
    // =========================================================================
    const libMinY = MAIN_12F_HEIGHT - 4.5;
    const libMaxY = MAIN_12F_HEIGHT - 0.6;

    const libRibbon = createBoxMesh(
      MAIN_MIN_X + 2.8,
      MAIN_MAX_X - 0.5,
      libMinY,
      libMaxY,
      NORTH_Z - 0.35,
      NORTH_Z + 0.1,
      LIBRARY_GLASS,
      0.15,
      0.85,
      isNight ? 0x38bdf8 : dayGlassGlow,
      isNight ? 0.95 : 0.3
    );
    const libSouthRibbon = createBoxMesh(
      MAIN_MIN_X + 2.8,
      MAIN_MAX_X - 0.5,
      libMinY,
      libMaxY,
      MAIN_SOUTH_Z - 0.1,
      MAIN_SOUTH_Z + 0.35,
      LIBRARY_GLASS,
      0.15,
      0.85,
      isNight ? 0x38bdf8 : dayGlassGlow,
      isNight ? 0.95 : 0.3
    );
    const libEastRibbon = createBoxMesh(
      MAIN_MAX_X - 0.1,
      MAIN_MAX_X + 0.35,
      libMinY,
      libMaxY,
      NORTH_Z + 0.5,
      MAIN_SOUTH_Z - 0.5,
      LIBRARY_GLASS,
      0.15,
      0.85,
      isNight ? 0x38bdf8 : dayGlassGlow,
      isNight ? 0.95 : 0.3
    );
    group.add(libRibbon, libSouthRibbon, libEastRibbon);
    windows.push(
      { mesh: libRibbon, nightColor: 0x38bdf8, dayColor: LIBRARY_GLASS },
      { mesh: libSouthRibbon, nightColor: 0x38bdf8, dayColor: LIBRARY_GLASS },
      { mesh: libEastRibbon, nightColor: 0x38bdf8, dayColor: LIBRARY_GLASS }
    );

    // Vertical structural mullions across top library ribbon
    for (let lx = MAIN_MIN_X + 3.0; lx <= MAIN_MAX_X - 1.0; lx += 2.8) {
      const libMullion = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, libMaxY - libMinY + 0.2, 0.45),
        spineFrameMat
      );
      libMullion.position.set(lx, (libMinY + libMaxY) / 2, NORTH_Z - 0.15);
      group.add(libMullion);
    }

    // Cantilevered Flat Concrete Roof Overhang
    const roofOverhang = createBoxMesh(
      MAIN_MIN_X - 1.0,
      MAIN_MAX_X + 1.0,
      MAIN_12F_HEIGHT - 0.6,
      MAIN_12F_HEIGHT + 0.8,
      NORTH_Z - 1.0,
      MAIN_SOUTH_Z + 1.0,
      FAÇADE_DARK_CONCRETE
    );
    const roofGravel = createBoxMesh(
      MAIN_MIN_X + 0.5,
      MAIN_MAX_X - 0.5,
      MAIN_12F_HEIGHT + 0.8,
      MAIN_12F_HEIGHT + 0.9,
      NORTH_Z + 0.5,
      MAIN_SOUTH_Z - 0.5,
      ROOF_GRAVEL
    );
    group.add(roofOverhang, roofGravel);

    // =========================================================================
    // 7. ATTACHED 6-STORY CONCRETE FRAME WING (West Side, H = 21.0m)
    //    Matches real photograph: exposed concrete column-and-beam frame,
    //    scaffolding pipes, and green construction safety netting
    // =========================================================================
    const wingXStart = MAIN_MIN_X - 22.0;
    const wingXEnd = MAIN_MIN_X;
    const wingZStart = NORTH_Z + 2.0;
    const wingZEnd = MAIN_SOUTH_Z - 2.0;

    const frameMat = new THREE.MeshStandardMaterial({
      color: CONCRETE_FRAME_GREY,
      roughness: 0.9,
      metalness: 0.05,
    });
    const scaffoldMat = new THREE.MeshStandardMaterial({
      color: COLOR_SCAFFOLDING,
      roughness: 0.4,
      metalness: 0.8,
    });
    const netMat = new THREE.MeshStandardMaterial({
      color: COLOR_SAFETY_NET,
      roughness: 0.85,
      transparent: true,
      opacity: 0.72,
    });

    // Concrete columns grid
    const colR = 0.45;
    for (let cx = wingXStart; cx <= wingXEnd; cx += 5.5) {
      for (let cz = wingZStart; cz <= wingZEnd; cz += 6.5) {
        const colMesh = new THREE.Mesh(
          new THREE.BoxGeometry(colR * 2, ATTACHED_6F_HEIGHT, colR * 2),
          frameMat
        );
        colMesh.position.set(cx, ATTACHED_6F_HEIGHT / 2, cz);
        group.add(colMesh);
      }
    }

    // Concrete floor slabs for each of the 6 floors
    for (let f = 1; f <= 6; f++) {
      const fy = f * 3.4;
      const slabMesh = createBoxMesh(
        wingXStart - 0.2,
        wingXEnd + 0.2,
        fy - 0.35,
        fy,
        wingZStart - 0.2,
        wingZEnd + 0.2,
        CONCRETE_FRAME_GREY
      );
      group.add(slabMesh);

      // Infill blockwork on alternating bays
      if (f <= 4) {
        const infill = createBoxMesh(
          wingXStart + 0.5,
          wingXStart + 5.0,
          fy - 3.0,
          fy - 0.35,
          wingZStart + 0.5,
          wingZEnd - 0.5,
          FAÇADE_CONCRETE_GREY,
          0.9,
          0.05
        );
        group.add(infill);
      }
    }

    // Scaffolding frame pipes + Green Safety Netting (matching photograph)
    const scaffoldW = wingXEnd - wingXStart + 1.2;
    const scaffoldH = ATTACHED_6F_HEIGHT + 1.5;
    // Green mesh netting screen on North & West exterior
    const netNorth = new THREE.Mesh(
      new THREE.PlaneGeometry(scaffoldW, scaffoldH),
      netMat
    );
    netNorth.position.set((wingXStart + wingXEnd) / 2, scaffoldH / 2, wingZStart - 0.8);
    group.add(netNorth);

    const netWest = new THREE.Mesh(
      new THREE.PlaneGeometry(wingZEnd - wingZStart, scaffoldH),
      netMat
    );
    netWest.position.set(wingXStart - 0.8, scaffoldH / 2, (wingZStart + wingZEnd) / 2);
    netWest.rotation.y = -Math.PI / 2;
    group.add(netWest);

    // Scaffolding steel poles
    for (let sx = wingXStart - 0.8; sx <= wingXEnd; sx += 3.2) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, scaffoldH, 6),
        scaffoldMat
      );
      pole.position.set(sx, scaffoldH / 2, wingZStart - 0.8);
      group.add(pole);
    }

    // =========================================================================
    // 8. PEDESTRIAN PROMENADE & BLACK-AND-WHITE CHECKERED CURBS
    //    Along the North base of CV Raman Block (matching real photograph)
    // =========================================================================
    const promMinX = MAIN_MIN_X - 24.0;
    const promMaxX = MAIN_MAX_X + 15.0;
    const promMinZ = NORTH_Z - 10.0;
    const promMaxZ = NORTH_Z - 0.5;

    // Stone paving promenade
    const paverMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.85,
      metalness: 0.05,
    });
    const promMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(promMaxX - promMinX, promMaxZ - promMinZ),
      paverMat
    );
    promMesh.position.set((promMinX + promMaxX) / 2, 0.06, (promMinZ + promMaxZ) / 2);
    promMesh.rotation.x = -Math.PI / 2;
    promMesh.receiveShadow = true;
    group.add(promMesh);

    // North-South connecting walkway from CV Raman promenade to the main road
    const connectWalk = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 120.0),
      paverMat
    );
    connectWalk.position.set(MAIN_MIN_X - 24.0, 0.06, promMinZ + 60.0);
    connectWalk.rotation.x = -Math.PI / 2;
    connectWalk.receiveShadow = true;
    group.add(connectWalk);

    // Checkered Curb Stone strip along the walkway edge
    const curbTex = getCheckeredCurbTexture();
    const curbMat = new THREE.MeshStandardMaterial({
      map: curbTex,
      roughness: 0.65,
    });
    const curbGeo = new THREE.BoxGeometry(promMaxX - promMinX, 0.22, 0.35);
    const curbMesh = new THREE.Mesh(curbGeo, curbMat);
    curbMesh.position.set((promMinX + promMaxX) / 2, 0.11, promMinZ);
    curbMesh.receiveShadow = true;
    group.add(curbMesh);

    // Dense low green hedges along promenade
    const hedgeMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.9,
    });
    const hedgeGeo = new THREE.BoxGeometry(promMaxX - promMinX - 10, 0.65, 0.8);
    const hedgeMesh = new THREE.Mesh(hedgeGeo, hedgeMat);
    hedgeMesh.position.set((promMinX + promMaxX) / 2, 0.35, promMinZ - 0.6);
    group.add(hedgeMesh);

    // Slender walkway lamp bollards
    const bollardMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 });
    const bollardHeadMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: isNight ? 0xfef08a : 0x000000,
      emissiveIntensity: isNight ? 1.0 : 0.0,
    });
    for (let bx = promMinX + 5.0; bx <= promMaxX - 5.0; bx += 14.0) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 3.8, 8), bollardMat);
      pole.position.set(bx, 1.9, promMinZ - 1.2);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 0.35), bollardHeadMat);
      head.position.set(bx, 3.8, promMinZ - 1.0);
      group.add(pole, head);
    }

    group.userData = { name: 'CV Raman Block', feature, floors: 12 };

    return {
      group,
      windows,
      labelPos: new THREE.Vector3(mainCenterX, MAIN_12F_HEIGHT + 6, mainCenterZ),
      name: 'CV Raman Block',
      category: 'Academic',
      color: '#828c94',
      floors: 12,
    };
  }
}
