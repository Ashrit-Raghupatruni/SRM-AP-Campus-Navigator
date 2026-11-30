import * as THREE from 'three';
import { ArchitecturalMeshResult, createBoxMesh } from './MeshUtils';
import { latLngToLocal } from '../geo';

/**
 * Procedural 3D Architectural Reconstruction for CV Raman Block (Academic Block III / srmap_bldg_20).
 * Matches the authentic satellite top-view imagery (media_1796024197120_484739f1.jpg):
 * - 12-Story Monumental Main Academic & Central Library Tower (Height: 42.0m, X in [-157.7, -115.7])
 * - Twin Rooftop Glass Skylight Atriums on Main Tower (Flooding Central Library with daylight)
 * - 5-Story Western Annex Wing (Height: 18.0m, X in [-196.4, -157.7])
 * - 6-Story South Courtyard & Stepped Terrace Wing (Height: 21.0m, with 4x5 square skylight matrix)
 * - 5-Story Eastern Side Arc / Faceted Wing (Height: 18.0m, X in [-115.7, -83.8], extending 31.9m east)
 * - Eastern Side Arc Chevron Roof with Saw-Tooth Skylights & East Entrance Portal facing SR Block
 * - Internal CV to NAB Entrance & Covered Skybridge Portal exiting south directly towards NAB
 */
export class CVRamanBlockGenerator {
  static generate(feature: any, isNight: boolean): ArchitecturalMeshResult {
    const group = new THREE.Group();
    const windows: { mesh: THREE.Mesh; nightColor: number; dayColor: number }[] = [];

    // Authentic Material Colors
    const FAÇADE_PRECAST_WHITE = 0xf1f5f9;
    const FAÇADE_DARK_CONCRETE = 0x475569;
    const CURTAIN_GLASS = 0x1e6b7b;
    const LIBRARY_GLASS = 0x1e6b7b;
    const VOID_BACKWALL_WARM = 0xfde047;
    const ROOF_GRAVEL = 0x94a3b8;
    const PILOTIS_COLOR = 0x334155;
    const COLOR_NIGHT_WINDOW = 0xfbbf24;
    const COLOR_SKYLIGHT_FRAME = 0x1e293b;
    const COLOR_SKYLIGHT_GLASS = 0x38bdf8;
    const COLOR_WARM_LOBBY = 0xfef08a;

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
    // Total X: [-196.44, -83.82]
    const WEST_MIN_X = bldgMinX < -190 ? bldgMinX : -196.44;
    const TOWER_MIN_X = -157.70;
    const TOWER_MAX_X = -115.72;
    const EAST_MAX_X = bldgMaxX > -90 ? bldgMaxX : -83.82;

    const NORTH_Z = northZ < 225 ? northZ : 219.27;
    const MAIN_SOUTH_Z = 256.97;
    const COURTYARD_SOUTH_Z = southZ > 270 ? southZ : 274.83;

    const WEST_ANNEX_H = 18.0;   // 5 Floors
    const SOUTH_COURTYARD_H = 21.0; // 6 Floors (User specified: "South country yard is only upto 6 floors")
    const EAST_ARC_H = 18.0;     // 5 Floors
    const TOWER_HEIGHT = 42.0;   // 12 Floors

    const dayGlassGlow = 0x0d4a5a;

    // =============================================================
    // 1. Ground Pilotis Colonnade (Elevated 5.0m ground floor)
    // =============================================================
    for (let x = WEST_MIN_X + 4; x <= EAST_MAX_X - 4; x += 8.5) {
      const colNorth = createBoxMesh(x - 0.45, x + 0.45, 0, 5.0, NORTH_Z, NORTH_Z + 0.9, PILOTIS_COLOR);
      const colSouth = createBoxMesh(x - 0.45, x + 0.45, 0, 5.0, MAIN_SOUTH_Z - 0.9, MAIN_SOUTH_Z, PILOTIS_COLOR);
      group.add(colNorth, colSouth);
    }

    // Glazed Central Reception Lobby & Atrium
    const groundLobby = createBoxMesh(
      TOWER_MIN_X + 2,
      TOWER_MAX_X - 2,
      0.15,
      5.0,
      NORTH_Z + 1.2,
      MAIN_SOUTH_Z - 1.2,
      0x1e293b,
      0.2,
      0.7
    );
    group.add(groundLobby);

    // =============================================================
    // 2. 5-Story Western Annex Wing (H = 18.0m, X: [-196.4, -157.7])
    // =============================================================
    const westWing = createBoxMesh(WEST_MIN_X, TOWER_MIN_X, 5.0, WEST_ANNEX_H, NORTH_Z, MAIN_SOUTH_Z, FAÇADE_PRECAST_WHITE);
    const westParapet = createBoxMesh(WEST_MIN_X, TOWER_MIN_X, WEST_ANNEX_H, WEST_ANNEX_H + 1.2, NORTH_Z, MAIN_SOUTH_Z, FAÇADE_DARK_CONCRETE);
    group.add(westWing, westParapet);

    // Ribbon windows on Western Annex Wing
    for (let f = 1; f <= 4; f++) {
      const y = 5.0 + f * 3.0;
      const winSouth = createBoxMesh(
        WEST_MIN_X + 2, TOWER_MIN_X - 2, y, y + 1.6, MAIN_SOUTH_Z - 0.2, MAIN_SOUTH_Z + 0.2,
        CURTAIN_GLASS, 0.25, 0.15, isNight ? COLOR_NIGHT_WINDOW : dayGlassGlow, isNight ? 0.8 : 0.22
      );
      const winNorth = createBoxMesh(
        WEST_MIN_X + 2, TOWER_MIN_X - 2, y, y + 1.6, NORTH_Z - 0.2, NORTH_Z + 0.2,
        CURTAIN_GLASS, 0.25, 0.15, isNight ? COLOR_NIGHT_WINDOW : dayGlassGlow, isNight ? 0.8 : 0.22
      );
      const winWest = createBoxMesh(
        WEST_MIN_X - 0.2, WEST_MIN_X + 0.2, y, y + 1.6, NORTH_Z + 2, MAIN_SOUTH_Z - 2,
        CURTAIN_GLASS, 0.25, 0.15, isNight ? COLOR_NIGHT_WINDOW : dayGlassGlow, isNight ? 0.8 : 0.22
      );
      group.add(winSouth, winNorth, winWest);
      windows.push(
        { mesh: winSouth, nightColor: COLOR_NIGHT_WINDOW, dayColor: CURTAIN_GLASS },
        { mesh: winNorth, nightColor: COLOR_NIGHT_WINDOW, dayColor: CURTAIN_GLASS },
        { mesh: winWest, nightColor: COLOR_NIGHT_WINDOW, dayColor: CURTAIN_GLASS }
      );
    }

    // =============================================================
    // 3. 6-Story South Courtyard Wing (H = 21.0m, X: [-181.0, -157.0])
    // =============================================================
    const courtyardMinX = -181.0;
    const courtyardMaxX = -157.0;
    const courtyardBody = createBoxMesh(
      courtyardMinX,
      courtyardMaxX,
      0,
      SOUTH_COURTYARD_H,
      MAIN_SOUTH_Z,
      COURTYARD_SOUTH_Z,
      FAÇADE_PRECAST_WHITE
    );
    const courtyardParapet = createBoxMesh(
      courtyardMinX - 0.3,
      courtyardMaxX + 0.3,
      SOUTH_COURTYARD_H,
      SOUTH_COURTYARD_H + 1.2,
      MAIN_SOUTH_Z - 0.3,
      COURTYARD_SOUTH_Z + 0.3,
      FAÇADE_DARK_CONCRETE
    );
    const courtyardRoof = createBoxMesh(
      courtyardMinX + 0.5,
      courtyardMaxX - 0.5,
      SOUTH_COURTYARD_H + 0.1,
      SOUTH_COURTYARD_H + 0.2,
      MAIN_SOUTH_Z + 0.5,
      COURTYARD_SOUTH_Z - 0.5,
      ROOF_GRAVEL
    );
    group.add(courtyardBody, courtyardParapet, courtyardRoof);

    // Ribbon windows on South Courtyard Wing (Floors 1-6)
    for (let f = 1; f <= 5; f++) {
      const y = f * 3.5;
      const cWinSouth = createBoxMesh(
        courtyardMinX + 1.5, courtyardMaxX - 1.5, y + 0.8, y + 2.4,
        COURTYARD_SOUTH_Z - 0.2, COURTYARD_SOUTH_Z + 0.2,
        CURTAIN_GLASS, 0.25, 0.15, isNight ? COLOR_NIGHT_WINDOW : dayGlassGlow, isNight ? 0.75 : 0.22
      );
      const cWinWest = createBoxMesh(
        courtyardMinX - 0.2, courtyardMinX + 0.2, y + 0.8, y + 2.4,
        MAIN_SOUTH_Z + 1.5, COURTYARD_SOUTH_Z - 1.5,
        CURTAIN_GLASS, 0.25, 0.15, isNight ? COLOR_NIGHT_WINDOW : dayGlassGlow, isNight ? 0.75 : 0.22
      );
      group.add(cWinSouth, cWinWest);
      windows.push(
        { mesh: cWinSouth, nightColor: COLOR_NIGHT_WINDOW, dayColor: CURTAIN_GLASS },
        { mesh: cWinWest, nightColor: COLOR_NIGHT_WINDOW, dayColor: CURTAIN_GLASS }
      );
    }

    // Iconic 4x5 Matrix of Square Skylights on South Courtyard Roof Deck
    const skylightMat = new THREE.MeshStandardMaterial({
      color: COLOR_SKYLIGHT_GLASS,
      roughness: 0.15,
      metalness: 0.85,
      emissive: isNight ? 0x0284c7 : 0x075985,
      emissiveIntensity: isNight ? 0.8 : 0.3,
    });
    const skylightFrameMat = new THREE.MeshStandardMaterial({ color: COLOR_SKYLIGHT_FRAME, roughness: 0.5 });
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 4; col++) {
        const sx = courtyardMinX + 3.2 + col * 4.8;
        const sz = MAIN_SOUTH_Z + 3.0 + row * 3.4;
        const sBox = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.6, 2.0), skylightMat);
        sBox.position.set(sx, SOUTH_COURTYARD_H + 0.5, sz);
        const sFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.3, 2.2), skylightFrameMat);
        sFrame.position.set(sx, SOUTH_COURTYARD_H + 0.25, sz);
        group.add(sBox, sFrame);
      }
    }

    // =============================================================
    // 4. 12-Story Main Tower (H = 42.0m, X: [-157.7, -115.7])
    // =============================================================
    const VOID_MIN_X = TOWER_MIN_X + (TOWER_MAX_X - TOWER_MIN_X) * 0.22;
    const VOID_MAX_X = TOWER_MIN_X + (TOWER_MAX_X - TOWER_MIN_X) * 0.78;
    const VOID_DEPTH_Z = Math.min(10.0, (MAIN_SOUTH_Z - NORTH_Z) * 0.25);
    const LOWER_VOID_MIN_Y = 13.5;
    const LOWER_VOID_MAX_Y = 21.0;
    const UPPER_VOID_MIN_Y = 23.5;
    const UPPER_VOID_MAX_Y = 31.0;

    const leftTower = createBoxMesh(TOWER_MIN_X, VOID_MIN_X, 5.0, TOWER_HEIGHT, NORTH_Z, MAIN_SOUTH_Z, FAÇADE_PRECAST_WHITE);
    const rightTower = createBoxMesh(VOID_MAX_X, TOWER_MAX_X, 5.0, TOWER_HEIGHT, NORTH_Z, MAIN_SOUTH_Z, FAÇADE_PRECAST_WHITE);
    const rearTower = createBoxMesh(VOID_MIN_X, VOID_MAX_X, 5.0, TOWER_HEIGHT, NORTH_Z + VOID_DEPTH_Z, MAIN_SOUTH_Z, FAÇADE_PRECAST_WHITE);
    group.add(leftTower, rightTower, rearTower);

    // Floors 1-4 Solid Podium Base beneath voids
    const voidPodium = createBoxMesh(VOID_MIN_X, VOID_MAX_X, 5.0, LOWER_VOID_MIN_Y, NORTH_Z, NORTH_Z + VOID_DEPTH_Z, FAÇADE_PRECAST_WHITE);
    const crownBridge = createBoxMesh(VOID_MIN_X, VOID_MAX_X, UPPER_VOID_MAX_Y, TOWER_HEIGHT, NORTH_Z, NORTH_Z + VOID_DEPTH_Z, FAÇADE_PRECAST_WHITE);
    const midBridge = createBoxMesh(VOID_MIN_X, VOID_MAX_X, LOWER_VOID_MAX_Y, UPPER_VOID_MIN_Y, NORTH_Z, NORTH_Z + VOID_DEPTH_Z, FAÇADE_DARK_CONCRETE);
    group.add(voidPodium, crownBridge, midBridge);

    // North Facade Monumental Sky-Atrium Voids with Warm Glowing Study Lounges
    const lowerVoidGlow = createBoxMesh(
      VOID_MIN_X + 0.5, VOID_MAX_X - 0.5,
      LOWER_VOID_MIN_Y + 0.5, LOWER_VOID_MAX_Y - 0.5,
      NORTH_Z + VOID_DEPTH_Z - 0.3, NORTH_Z + VOID_DEPTH_Z,
      VOID_BACKWALL_WARM,
      0.3, 0.1,
      isNight ? 0xfbbf24 : 0x000000,
      isNight ? 0.95 : 0.0
    );
    const upperVoidGlow = createBoxMesh(
      VOID_MIN_X + 0.5, VOID_MAX_X - 0.5,
      UPPER_VOID_MIN_Y + 0.5, UPPER_VOID_MAX_Y - 0.5,
      NORTH_Z + VOID_DEPTH_Z - 0.3, NORTH_Z + VOID_DEPTH_Z,
      VOID_BACKWALL_WARM,
      0.3, 0.1,
      isNight ? 0xfbbf24 : 0x000000,
      isNight ? 0.95 : 0.0
    );
    group.add(lowerVoidGlow, upperVoidGlow);
    windows.push(
      { mesh: lowerVoidGlow, nightColor: 0xfbbf24, dayColor: VOID_BACKWALL_WARM },
      { mesh: upperVoidGlow, nightColor: 0xfbbf24, dayColor: VOID_BACKWALL_WARM }
    );

    // North Facade Vertical Sky-Blue Glass Curtain Spines
    const spineW = 3.6;
    const leftGlassSpine = createBoxMesh(VOID_MIN_X - spineW, VOID_MIN_X, 5.0, TOWER_HEIGHT, NORTH_Z - 0.3, NORTH_Z + 0.2, CURTAIN_GLASS, 0.25, 0.15, dayGlassGlow, 0.22);
    const rightGlassSpine = createBoxMesh(VOID_MAX_X, VOID_MAX_X + spineW, 5.0, TOWER_HEIGHT, NORTH_Z - 0.3, NORTH_Z + 0.2, CURTAIN_GLASS, 0.25, 0.15, dayGlassGlow, 0.22);
    group.add(leftGlassSpine, rightGlassSpine);

    // South Facade Ribbon Windows & Slabs (Floors 1-9)
    for (let f = 1; f <= 9; f++) {
      const y = 5.0 + (f - 1) * 3.1;
      const southSlab = createBoxMesh(TOWER_MIN_X - 0.4, TOWER_MAX_X + 0.4, y, y + 0.3, MAIN_SOUTH_Z - 0.4, MAIN_SOUTH_Z + 0.6, FAÇADE_PRECAST_WHITE);
      group.add(southSlab);
      const southWin = createBoxMesh(
        TOWER_MIN_X + 1.0, TOWER_MAX_X - 1.0, y + 0.5, y + 2.2, MAIN_SOUTH_Z - 0.15, MAIN_SOUTH_Z + 0.25,
        CURTAIN_GLASS, 0.25, 0.15, isNight ? COLOR_NIGHT_WINDOW : dayGlassGlow, isNight ? 0.75 : 0.22
      );
      group.add(southWin);
      windows.push({ mesh: southWin, nightColor: COLOR_NIGHT_WINDOW, dayColor: CURTAIN_GLASS });
    }

    // Floors 10-12: Full 360-Degree Panoramic Ribbon Curtain Glass (Central Library)
    const libYMin = TOWER_HEIGHT - 9.0;
    const libYMax = TOWER_HEIGHT - 1.0;
    const libNorth = createBoxMesh(TOWER_MIN_X - 0.3, TOWER_MAX_X + 0.3, libYMin, libYMax, NORTH_Z - 0.3, NORTH_Z + 0.2, LIBRARY_GLASS, 0.25, 0.15, isNight ? 0x38bdf8 : dayGlassGlow, isNight ? 0.9 : 0.25);
    const libSouth = createBoxMesh(TOWER_MIN_X - 0.3, TOWER_MAX_X + 0.3, libYMin, libYMax, MAIN_SOUTH_Z - 0.2, MAIN_SOUTH_Z + 0.3, LIBRARY_GLASS, 0.25, 0.15, isNight ? 0x38bdf8 : dayGlassGlow, isNight ? 0.9 : 0.25);
    const libWest = createBoxMesh(TOWER_MIN_X - 0.3, TOWER_MIN_X + 0.2, libYMin, libYMax, NORTH_Z - 0.3, MAIN_SOUTH_Z + 0.3, LIBRARY_GLASS, 0.25, 0.15, isNight ? 0x38bdf8 : dayGlassGlow, isNight ? 0.9 : 0.25);
    group.add(libNorth, libSouth, libWest);
    windows.push(
      { mesh: libNorth, nightColor: 0x38bdf8, dayColor: LIBRARY_GLASS },
      { mesh: libSouth, nightColor: 0x38bdf8, dayColor: LIBRARY_GLASS },
      { mesh: libWest, nightColor: 0x38bdf8, dayColor: LIBRARY_GLASS }
    );

    // Overhanging Dark Concrete Brow Cap
    const browCap = createBoxMesh(TOWER_MIN_X - 1.4, TOWER_MAX_X + 1.4, TOWER_HEIGHT, TOWER_HEIGHT + 1.4, NORTH_Z - 1.4, MAIN_SOUTH_Z + 1.4, FAÇADE_DARK_CONCRETE);
    const roofGravel = createBoxMesh(TOWER_MIN_X + 0.5, TOWER_MAX_X - 0.5, TOWER_HEIGHT + 1.2, TOWER_HEIGHT + 1.3, NORTH_Z + 0.5, MAIN_SOUTH_Z - 0.5, ROOF_GRAVEL);
    group.add(browCap, roofGravel);

    // =============================================================
    // 5. Twin Monumental Rooftop Glass Skylight Atriums
    // =============================================================
    const createRooftopSkylightAtrium = (minX: number, maxX: number, minZ: number, maxZ: number) => {
      const atGroup = new THREE.Group();
      const w = maxX - minX;
      const d = maxZ - minZ;
      const h = 3.6;

      // Base concrete kerb
      const kerb = createBoxMesh(minX, maxX, TOWER_HEIGHT + 1.2, TOWER_HEIGHT + 1.8, minZ, maxZ, FAÇADE_DARK_CONCRETE);
      atGroup.add(kerb);

      // Glass pitched gable roof
      const gableMat = new THREE.MeshStandardMaterial({
        color: COLOR_SKYLIGHT_GLASS,
        roughness: 0.12,
        metalness: 0.88,
        transparent: true,
        opacity: 0.85,
        emissive: isNight ? 0x0284c7 : 0x0369a1,
        emissiveIntensity: isNight ? 0.9 : 0.35,
      });

      const pitchShape = new THREE.Shape();
      pitchShape.moveTo(-w / 2, 0);
      pitchShape.lineTo(0, h);
      pitchShape.lineTo(w / 2, 0);
      pitchShape.closePath();

      const pitchGeo = new THREE.ExtrudeGeometry(pitchShape, { depth: d, bevelEnabled: false });
      pitchGeo.translate(0, 0, -d / 2);
      const pitchMesh = new THREE.Mesh(pitchGeo, gableMat);
      pitchMesh.position.set((minX + maxX) / 2, TOWER_HEIGHT + 1.8, (minZ + maxZ) / 2);
      atGroup.add(pitchMesh);

      // Steel structural mullions
      const mullionMat = new THREE.MeshStandardMaterial({ color: COLOR_SKYLIGHT_FRAME, roughness: 0.5 });
      for (let z = minZ; z <= maxZ; z += 3.8) {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.25, 0.25), mullionMat);
        frame.position.set((minX + maxX) / 2, TOWER_HEIGHT + 1.8, z);
        atGroup.add(frame);
      }
      return atGroup;
    };

    // Atrium 1 (West Atrium Skylight)
    const skylightWest = createRooftopSkylightAtrium(-150.0, -138.0, 227.0, 248.0);
    // Atrium 2 (East Atrium Skylight)
    const skylightEast = createRooftopSkylightAtrium(-134.0, -122.0, 227.0, 248.0);
    group.add(skylightWest, skylightEast);

    // =============================================================
    // 6. 5-Story Eastern Side Arc / Wing (H = 18.0m, X: [-115.7, -83.8])
    // =============================================================
    // Faceted 2D shape in XZ plane matching top-view satellite photograph
    const arcShape = new THREE.Shape();
    arcShape.moveTo(TOWER_MAX_X, -NORTH_Z);
    arcShape.lineTo(-114.09, -NORTH_Z);
    arcShape.lineTo(-87.73, -231.74);
    arcShape.lineTo(-83.82, -244.88);
    arcShape.lineTo(-83.82, -256.33);
    arcShape.lineTo(-89.36, -266.10);
    arcShape.lineTo(TOWER_MAX_X, -MAIN_SOUTH_Z);
    arcShape.closePath();

    const arcGeo = new THREE.ExtrudeGeometry(arcShape, {
      depth: EAST_ARC_H - 5.0,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.2,
      bevelThickness: 0.2,
    });
    arcGeo.rotateX(Math.PI / 2);
    arcGeo.translate(0, EAST_ARC_H, 0);

    const arcMesh = new THREE.Mesh(arcGeo, new THREE.MeshStandardMaterial({ color: FAÇADE_PRECAST_WHITE, roughness: 0.45 }));
    arcMesh.castShadow = true;
    arcMesh.receiveShadow = true;
    group.add(arcMesh);

    // Dark Stepped Slate Roof Deck for East Side Arc
    const arcRoofGeo = new THREE.ExtrudeGeometry(arcShape, {
      depth: 0.8,
      bevelEnabled: false,
    });
    arcRoofGeo.rotateX(Math.PI / 2);
    arcRoofGeo.translate(0, EAST_ARC_H + 0.8, 0);
    const arcRoofMesh = new THREE.Mesh(arcRoofGeo, new THREE.MeshStandardMaterial({ color: FAÇADE_DARK_CONCRETE, roughness: 0.6 }));
    group.add(arcRoofMesh);

    // Chevron Saw-Tooth Roof Ridges & Linear Skylights across East Side Arc
    const ridgeMat = new THREE.MeshStandardMaterial({ color: COLOR_SKYLIGHT_FRAME, roughness: 0.5 });
    const ridgeGlassMat = new THREE.MeshStandardMaterial({
      color: COLOR_SKYLIGHT_GLASS,
      roughness: 0.2,
      emissive: isNight ? 0x0284c7 : 0x075985,
      emissiveIntensity: isNight ? 0.7 : 0.2,
    });
    for (let rx = -110.0; rx <= -88.0; rx += 4.5) {
      const ridgeBar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 26.0), ridgeMat);
      ridgeBar.position.set(rx, EAST_ARC_H + 1.1, 245.0);
      ridgeBar.rotation.y = 0.22;
      const ridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.4, 25.0), ridgeGlassMat);
      ridgeGlass.position.set(rx, EAST_ARC_H + 1.25, 245.0);
      ridgeGlass.rotation.y = 0.22;
      group.add(ridgeBar, ridgeGlass);
    }

    // Windows on Eastern Side Arc Facades
    for (let f = 1; f <= 4; f++) {
      const y = 5.0 + f * 3.1;
      // East facet window
      const eastWin = createBoxMesh(-84.1, -83.5, y + 0.5, y + 2.1, 240.0, 258.0, CURTAIN_GLASS, 0.25, 0.15, isNight ? COLOR_NIGHT_WINDOW : dayGlassGlow, isNight ? 0.8 : 0.25);
      // Chamfer NE window
      const neWin = createBoxMesh(-100.0, -89.0, y + 0.5, y + 2.1, 222.0, 233.0, CURTAIN_GLASS, 0.25, 0.15, isNight ? COLOR_NIGHT_WINDOW : dayGlassGlow, isNight ? 0.8 : 0.25);
      // Chamfer SE window
      const seWin = createBoxMesh(-100.0, -89.0, y + 0.5, y + 2.1, 258.0, 265.0, CURTAIN_GLASS, 0.25, 0.15, isNight ? COLOR_NIGHT_WINDOW : dayGlassGlow, isNight ? 0.8 : 0.25);
      group.add(eastWin, neWin, seWin);
      windows.push(
        { mesh: eastWin, nightColor: COLOR_NIGHT_WINDOW, dayColor: CURTAIN_GLASS },
        { mesh: neWin, nightColor: COLOR_NIGHT_WINDOW, dayColor: CURTAIN_GLASS },
        { mesh: seWin, nightColor: COLOR_NIGHT_WINDOW, dayColor: CURTAIN_GLASS }
      );
    }

    // =============================================================
    // 7. CV Main Entrances & Covered Skybridge Corridor to NAB
    // =============================================================
    // A. East Grand Entrance Portal (Facing SR Block at X = -83.8, Z = 246.0)
    const eastPortalLobby = createBoxMesh(
      -86.0, -83.6,
      0, 6.0,
      242.0, 250.0,
      0x1e293b, 0.2, 0.8,
      isNight ? COLOR_WARM_LOBBY : 0x0d4a5a,
      isNight ? 0.95 : 0.3
    );
    const eastPortalCanopy = createBoxMesh(
      -87.0, -82.0,
      6.0, 6.6,
      241.0, 251.0,
      FAÇADE_DARK_CONCRETE, 0.4, 0.2
    );
    group.add(eastPortalLobby, eastPortalCanopy);

    // B. CV to NAB Indoor Connecting Skybridge Corridor (Path from inside CV Raman Block)
    // Exits through the South Wall of Main Tower at X = -137.0, Z = 256.0, heading south towards NAB
    const skybridgeX = -137.0;
    const skybridgeStartZ = MAIN_SOUTH_Z;
    const skybridgeEndZ = MAIN_SOUTH_Z + 18.0; // Extends south towards NAB apex

    // Enclosed glass skybridge corridor
    const skybridgeBody = createBoxMesh(
      skybridgeX - 3.2, skybridgeX + 3.2,
      0, 4.8,
      skybridgeStartZ, skybridgeEndZ,
      0x1e293b, 0.25, 0.8,
      isNight ? COLOR_WARM_LOBBY : 0x0d4a5a,
      isNight ? 0.85 : 0.25
    );
    const skybridgeRoof = createBoxMesh(
      skybridgeX - 3.6, skybridgeX + 3.6,
      4.8, 5.4,
      skybridgeStartZ, skybridgeEndZ,
      FAÇADE_DARK_CONCRETE, 0.4, 0.2
    );
    group.add(skybridgeBody, skybridgeRoof);

    // Structural support columns beneath the skybridge
    for (let sz = skybridgeStartZ + 4.0; sz <= skybridgeEndZ - 2.0; sz += 5.0) {
      for (const side of [-1, 1]) {
        const pCol = new THREE.Mesh(
          new THREE.CylinderGeometry(0.3, 0.3, 4.8, 8),
          new THREE.MeshStandardMaterial({ color: PILOTIS_COLOR, roughness: 0.6 })
        );
        pCol.position.set(skybridgeX + side * 2.8, 2.4, sz);
        group.add(pCol);
      }
    }

    const centerX = (WEST_MIN_X + EAST_MAX_X) / 2;
    const centerZ = (NORTH_Z + MAIN_SOUTH_Z) / 2;

    group.userData = { name: 'CV Raman Block', feature, floors: 12 };

    return {
      group,
      windows,
      labelPos: new THREE.Vector3(centerX, TOWER_HEIGHT + 6, centerZ),
      name: 'CV Raman Block',
      category: 'Academic',
      color: '#38bdf8',
      floors: 12,
    };
  }
}
