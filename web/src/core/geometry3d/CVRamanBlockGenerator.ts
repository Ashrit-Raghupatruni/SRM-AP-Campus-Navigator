import * as THREE from 'three';
import { ArchitecturalMeshResult, createBoxMesh } from './MeshUtils';
import { latLngToLocal } from '../geo';

/**
 * Procedural 3D Architectural Reconstruction for CV Raman Block (Academic Block III / srmap_bldg_20).
 * Matches the authentic satellite top-view imagery (media_1796024197120_484739f1.jpg) & user directives:
 * - ENTIRE Main CV Raman Block is a monumental 12-Story Monolith (Height: 42.0m, 12 Floors)
 *   spanning the full width from West (X = -196.4m, facing hostels) to East (X = -115.7m).
 * - Twin Monumental Rooftop Glass Skylight Atriums on the 12-story main roof (West & East atriums).
 * - Floors 10-12 (Central Library): Full 360-degree continuous panoramic ribbon curtain glass.
 * - North Facade: Monumental dual sky-atrium study voids with warm study illumination (#FDE047).
 * - Eastern Side Block: The ONLY lower-height section (Height: 21.0m, 6 Floors, X: [-115.7, -83.8]),
 *   featuring faceted chamfers, chevron saw-tooth roof skylights, and East Grand Entrance facing SR Block.
 * - Internal CV to NAB Entrance: Enclosed covered skybridge corridor connecting from inside CV to NAB 1st Arc.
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
    // Total X span: [-196.44, -83.82]
    const MAIN_MIN_X = bldgMinX < -190 ? bldgMinX : -196.44; // West edge facing hostels
    const MAIN_MAX_X = -115.72;                              // East junction with side block
    const SIDE_MAX_X = bldgMaxX > -90 ? bldgMaxX : -83.82;   // Easternmost tip of side block

    const NORTH_Z = northZ < 225 ? northZ : 219.27;
    const MAIN_SOUTH_Z = 256.97;
    const SOUTH_ANNEX_Z = southZ > 270 ? southZ : 274.83;

    const MAIN_12F_HEIGHT = 42.0;      // 12 FLOORS (42.0m) for Main Block & Front East Section
    const ATTACHED_6F_HEIGHT = 21.0;   // 6 FLOORS (21.0m) for the Two Attached Side Blocks / Courtyard Wings

    const dayGlassGlow = 0x0d4a5a;

    // =========================================================================
    // 1. Ground Pilotis Colonnade (Elevated 5.0m ground floor along entire block)
    // =========================================================================
    for (let x = MAIN_MIN_X + 4; x <= MAIN_MAX_X - 4; x += 8.5) {
      const colNorth = createBoxMesh(x - 0.45, x + 0.45, 0, 5.0, NORTH_Z, NORTH_Z + 0.9, PILOTIS_COLOR);
      const colSouth = createBoxMesh(x - 0.45, x + 0.45, 0, 5.0, MAIN_SOUTH_Z - 0.9, MAIN_SOUTH_Z, PILOTIS_COLOR);
      group.add(colNorth, colSouth);
    }

    // Double-Height Glazed Central Reception Lobby & Grand Atrium
    const grandLobby = createBoxMesh(
      MAIN_MIN_X + 2,
      MAIN_MAX_X - 2,
      0.15,
      5.0,
      NORTH_Z + 1.2,
      MAIN_SOUTH_Z - 1.2,
      0x1e293b,
      0.2,
      0.7
    );
    group.add(grandLobby);

    // =========================================================================
    // 2. Main CV Raman Block: Unified 12-Story Monolith (H = 42.0m, 12F)
    //    Full width from West (X = -196.4m) to East (X = -115.7m)
    // =========================================================================
    // A. Main Continuous Rectangular Tower Volume
    const mainTowerBody = createBoxMesh(
      MAIN_MIN_X,
      MAIN_MAX_X,
      5.0,
      MAIN_12F_HEIGHT,
      NORTH_Z,
      MAIN_SOUTH_Z,
      FAÇADE_PRECAST_WHITE
    );
    group.add(mainTowerBody);

    // B. The Two 6-Story Attached Side Blocks (South Courtyard & Annex Wings, H = 21.0m, 6F)
    // Wing 1: West South Courtyard Wing (X: [-181.0, -157.0], Z: [257.0, 274.8])
    const wing1Body = createBoxMesh(-181.0, -157.0, 0, ATTACHED_6F_HEIGHT, MAIN_SOUTH_Z, SOUTH_ANNEX_Z, FAÇADE_PRECAST_WHITE);
    const wing1Parapet = createBoxMesh(-181.3, -156.7, ATTACHED_6F_HEIGHT, ATTACHED_6F_HEIGHT + 1.2, MAIN_SOUTH_Z - 0.3, SOUTH_ANNEX_Z + 0.3, FAÇADE_DARK_CONCRETE);
    const wing1Roof = createBoxMesh(-180.6, -157.4, ATTACHED_6F_HEIGHT + 0.1, ATTACHED_6F_HEIGHT + 0.2, MAIN_SOUTH_Z + 0.5, SOUTH_ANNEX_Z - 0.5, ROOF_GRAVEL);
    group.add(wing1Body, wing1Parapet, wing1Roof);

    // Wing 2: East South Courtyard Wing with 4x4 Skylight Matrix (X: [-157.0, -137.0], Z: [257.0, 271.5])
    const wing2Body = createBoxMesh(-157.0, -137.0, 0, ATTACHED_6F_HEIGHT, MAIN_SOUTH_Z, MAIN_SOUTH_Z + 14.5, FAÇADE_PRECAST_WHITE);
    const wing2Parapet = createBoxMesh(-157.3, -136.7, ATTACHED_6F_HEIGHT, ATTACHED_6F_HEIGHT + 1.2, MAIN_SOUTH_Z - 0.3, MAIN_SOUTH_Z + 14.8, FAÇADE_DARK_CONCRETE);
    const wing2Roof = createBoxMesh(-156.6, -137.4, ATTACHED_6F_HEIGHT + 0.1, ATTACHED_6F_HEIGHT + 0.2, MAIN_SOUTH_Z + 0.5, MAIN_SOUTH_Z + 14.0, ROOF_GRAVEL);
    group.add(wing2Body, wing2Parapet, wing2Roof);

    // 4x4 Skylight Matrix on Wing 2 Roof
    for (let sx = -154.0; sx <= -140.0; sx += 4.5) {
      for (let sz = MAIN_SOUTH_Z + 3.0; sz <= MAIN_SOUTH_Z + 12.0; sz += 3.0) {
        const skFrame = createBoxMesh(sx - 1.2, sx + 1.2, ATTACHED_6F_HEIGHT + 0.2, ATTACHED_6F_HEIGHT + 0.6, sz - 1.0, sz + 1.0, COLOR_SKYLIGHT_FRAME);
        const skGlass = createBoxMesh(sx - 1.0, sx + 1.0, ATTACHED_6F_HEIGHT + 0.6, ATTACHED_6F_HEIGHT + 0.75, sz - 0.8, sz + 0.8, COLOR_SKYLIGHT_GLASS, 0.2, 0.85, isNight ? 0x0284c7 : 0x075985, isNight ? 0.7 : 0.25);
        group.add(skFrame, skGlass);
      }
    }

    // Ribbon windows on the two 6-floor attached side wings (Floors 1-6)
    for (let f = 1; f <= 5; f++) {
      const y = f * 3.4;
      const w1WinSouth = createBoxMesh(-179.5, -158.5, y + 0.5, y + 2.0, SOUTH_ANNEX_Z - 0.15, SOUTH_ANNEX_Z + 0.25, CURTAIN_GLASS, 0.25, 0.15, isNight ? COLOR_NIGHT_WINDOW : dayGlassGlow, isNight ? 0.75 : 0.22);
      const w1WinWest = createBoxMesh(-181.25, -180.85, y + 0.5, y + 2.0, MAIN_SOUTH_Z + 1.5, SOUTH_ANNEX_Z - 1.5, CURTAIN_GLASS, 0.25, 0.15, isNight ? COLOR_NIGHT_WINDOW : dayGlassGlow, isNight ? 0.75 : 0.22);
      const w2WinSouth = createBoxMesh(-155.5, -138.5, y + 0.5, y + 2.0, MAIN_SOUTH_Z + 14.35, MAIN_SOUTH_Z + 14.75, CURTAIN_GLASS, 0.25, 0.15, isNight ? COLOR_NIGHT_WINDOW : dayGlassGlow, isNight ? 0.75 : 0.22);
      group.add(w1WinSouth, w1WinWest, w2WinSouth);
      windows.push(
        { mesh: w1WinSouth, nightColor: COLOR_NIGHT_WINDOW, dayColor: CURTAIN_GLASS },
        { mesh: w1WinWest, nightColor: COLOR_NIGHT_WINDOW, dayColor: CURTAIN_GLASS },
        { mesh: w2WinSouth, nightColor: COLOR_NIGHT_WINDOW, dayColor: CURTAIN_GLASS }
      );
    }

    // C. North Facade Monumental Sky-Atrium Voids (Floors 5-7, centered on tower)
    const VOID_MIN_X = -162.0;
    const VOID_MAX_X = -132.0;
    const VOID_DEPTH_Z = 8.5;
    const LOWER_VOID_MIN_Y = 14.0;
    const LOWER_VOID_MAX_Y = 21.0;
    const UPPER_VOID_MIN_Y = 23.5;
    const UPPER_VOID_MAX_Y = 30.5;

    // Carve out void recess with warm study illumination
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

    // North Glass Railings on Sky Atriums
    const lowerRailing = createBoxMesh(VOID_MIN_X, VOID_MAX_X, LOWER_VOID_MIN_Y + 0.2, LOWER_VOID_MIN_Y + 1.4, NORTH_Z - 0.1, NORTH_Z + 0.1, CURTAIN_GLASS, 0.25, 0.15, dayGlassGlow, 0.25);
    const upperRailing = createBoxMesh(VOID_MIN_X, VOID_MAX_X, UPPER_VOID_MIN_Y + 0.2, UPPER_VOID_MIN_Y + 1.4, NORTH_Z - 0.1, NORTH_Z + 0.1, CURTAIN_GLASS, 0.25, 0.15, dayGlassGlow, 0.25);
    group.add(lowerRailing, upperRailing);

    // North Facade Vertical Sky-Blue Curtain Glass Spines
    const leftGlassSpine = createBoxMesh(VOID_MIN_X - 4.0, VOID_MIN_X, 5.0, MAIN_12F_HEIGHT, NORTH_Z - 0.25, NORTH_Z + 0.25, CURTAIN_GLASS, 0.25, 0.15, dayGlassGlow, 0.25);
    const rightGlassSpine = createBoxMesh(VOID_MAX_X, VOID_MAX_X + 4.0, 5.0, MAIN_12F_HEIGHT, NORTH_Z - 0.25, NORTH_Z + 0.25, CURTAIN_GLASS, 0.25, 0.15, dayGlassGlow, 0.25);
    group.add(leftGlassSpine, rightGlassSpine);

    // D. Full Horizontal Window Ribbons & Slab Eyebrows across Floors 1-9 (Full Width)
    for (let f = 1; f <= 9; f++) {
      const y = 5.0 + (f - 1) * 3.1;
      // North facade ribbon windows (skipping void center)
      const nWinWest = createBoxMesh(MAIN_MIN_X + 1.5, VOID_MIN_X - 4.5, y + 0.5, y + 2.2, NORTH_Z - 0.15, NORTH_Z + 0.25, CURTAIN_GLASS, 0.25, 0.15, isNight ? COLOR_NIGHT_WINDOW : dayGlassGlow, isNight ? 0.75 : 0.22);
      const nWinEast = createBoxMesh(VOID_MAX_X + 4.5, MAIN_MAX_X - 1.5, y + 0.5, y + 2.2, NORTH_Z - 0.15, NORTH_Z + 0.25, CURTAIN_GLASS, 0.25, 0.15, isNight ? COLOR_NIGHT_WINDOW : dayGlassGlow, isNight ? 0.75 : 0.22);
      // South facade ribbon windows
      const sWin = createBoxMesh(MAIN_MIN_X + 1.5, MAIN_MAX_X - 1.5, y + 0.5, y + 2.2, MAIN_SOUTH_Z - 0.15, MAIN_SOUTH_Z + 0.25, CURTAIN_GLASS, 0.25, 0.15, isNight ? COLOR_NIGHT_WINDOW : dayGlassGlow, isNight ? 0.75 : 0.22);
      // West facade ribbon windows (Facing Hostels)
      const wWin = createBoxMesh(MAIN_MIN_X - 0.15, MAIN_MIN_X + 0.25, y + 0.5, y + 2.2, NORTH_Z + 2.0, MAIN_SOUTH_Z - 2.0, CURTAIN_GLASS, 0.25, 0.15, isNight ? COLOR_NIGHT_WINDOW : dayGlassGlow, isNight ? 0.75 : 0.22);

      group.add(nWinWest, nWinEast, sWin, wWin);
      windows.push(
        { mesh: nWinWest, nightColor: COLOR_NIGHT_WINDOW, dayColor: CURTAIN_GLASS },
        { mesh: nWinEast, nightColor: COLOR_NIGHT_WINDOW, dayColor: CURTAIN_GLASS },
        { mesh: sWin, nightColor: COLOR_NIGHT_WINDOW, dayColor: CURTAIN_GLASS },
        { mesh: wWin, nightColor: COLOR_NIGHT_WINDOW, dayColor: CURTAIN_GLASS }
      );

      // Cantilever floor slab eyebrows
      const nSlab = createBoxMesh(MAIN_MIN_X - 0.3, MAIN_MAX_X + 0.3, y, y + 0.3, NORTH_Z - 0.4, NORTH_Z + 0.4, FAÇADE_PRECAST_WHITE);
      const sSlab = createBoxMesh(MAIN_MIN_X - 0.3, MAIN_MAX_X + 0.3, y, y + 0.3, MAIN_SOUTH_Z - 0.4, MAIN_SOUTH_Z + 0.4, FAÇADE_PRECAST_WHITE);
      group.add(nSlab, sSlab);
    }

    // E. Floors 10-12 (Central Library): Full 360-Degree Panoramic Ribbon Curtain Glass
    const libYMin = MAIN_12F_HEIGHT - 9.0;
    const libYMax = MAIN_12F_HEIGHT - 0.8;
    const libNorth = createBoxMesh(MAIN_MIN_X - 0.3, MAIN_MAX_X + 0.3, libYMin, libYMax, NORTH_Z - 0.3, NORTH_Z + 0.2, LIBRARY_GLASS, 0.25, 0.15, isNight ? 0x38bdf8 : dayGlassGlow, isNight ? 0.9 : 0.25);
    const libSouth = createBoxMesh(MAIN_MIN_X - 0.3, MAIN_MAX_X + 0.3, libYMin, libYMax, MAIN_SOUTH_Z - 0.2, MAIN_SOUTH_Z + 0.3, LIBRARY_GLASS, 0.25, 0.15, isNight ? 0x38bdf8 : dayGlassGlow, isNight ? 0.9 : 0.25);
    const libWest = createBoxMesh(MAIN_MIN_X - 0.3, MAIN_MIN_X + 0.2, libYMin, libYMax, NORTH_Z - 0.3, MAIN_SOUTH_Z + 0.3, LIBRARY_GLASS, 0.25, 0.15, isNight ? 0x38bdf8 : dayGlassGlow, isNight ? 0.9 : 0.25);

    group.add(libNorth, libSouth, libWest);
    windows.push(
      { mesh: libNorth, nightColor: 0x38bdf8, dayColor: LIBRARY_GLASS },
      { mesh: libSouth, nightColor: 0x38bdf8, dayColor: LIBRARY_GLASS },
      { mesh: libWest, nightColor: 0x38bdf8, dayColor: LIBRARY_GLASS }
    );

    // F. Overhanging Dark Concrete Brow Cap & Roof Deck
    const browCap = createBoxMesh(MAIN_MIN_X - 1.2, MAIN_MAX_X + 1.2, MAIN_12F_HEIGHT, MAIN_12F_HEIGHT + 1.4, NORTH_Z - 1.2, MAIN_SOUTH_Z + 1.2, FAÇADE_DARK_CONCRETE);
    const roofDeck = createBoxMesh(MAIN_MIN_X + 0.4, MAIN_MAX_X - 0.4, MAIN_12F_HEIGHT + 1.2, MAIN_12F_HEIGHT + 1.3, NORTH_Z + 0.4, MAIN_SOUTH_Z - 0.4, ROOF_GRAVEL);
    group.add(browCap, roofDeck);

    // =========================================================================
    // 3. Twin Monumental Rooftop Glass Skylight Atriums on 12-Story Roof
    // =========================================================================
    const createRooftopSkylightAtrium = (minX: number, maxX: number, minZ: number, maxZ: number) => {
      const atGroup = new THREE.Group();
      const w = maxX - minX;
      const d = maxZ - minZ;
      const h = 3.8;

      // Base concrete kerb
      const kerb = createBoxMesh(minX, maxX, MAIN_12F_HEIGHT + 1.2, MAIN_12F_HEIGHT + 1.8, minZ, maxZ, FAÇADE_DARK_CONCRETE);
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
      pitchMesh.position.set((minX + maxX) / 2, MAIN_12F_HEIGHT + 1.8, (minZ + maxZ) / 2);
      atGroup.add(pitchMesh);

      // Steel structural mullions
      const mullionMat = new THREE.MeshStandardMaterial({ color: COLOR_SKYLIGHT_FRAME, roughness: 0.5 });
      for (let z = minZ; z <= maxZ; z += 3.8) {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.25, 0.25), mullionMat);
        frame.position.set((minX + maxX) / 2, MAIN_12F_HEIGHT + 1.8, z);
        atGroup.add(frame);
      }
      return atGroup;
    };

    // Atrium 1 (West Skylight Atrium, centered over west academic atriums)
    const skylightWest = createRooftopSkylightAtrium(-178.0, -156.0, 227.0, 248.0);
    // Atrium 2 (East Skylight Atrium, centered over Central Library atriums)
    const skylightEast = createRooftopSkylightAtrium(-142.0, -120.0, 227.0, 248.0);
    group.add(skylightWest, skylightEast);

    // =========================================================================
    // 4. Front East Block: 12-Story Monumental Section (H = 42.0m, X: [-115.7, -83.8])
    //    Moved from attached side to front, replacing the 6-floor section with 12 floors
    // =========================================================================
    // Faceted 2D shape in XZ plane matching top-view satellite photograph
    const arcShape = new THREE.Shape();
    arcShape.moveTo(MAIN_MAX_X, NORTH_Z);
    arcShape.lineTo(-114.09, NORTH_Z);
    arcShape.lineTo(-87.73, 231.74);
    arcShape.lineTo(-83.82, 244.88);
    arcShape.lineTo(-83.82, 256.33);
    arcShape.lineTo(-89.36, 266.10);
    arcShape.lineTo(MAIN_MAX_X, MAIN_SOUTH_Z);
    arcShape.closePath();

    const arcGeo = new THREE.ExtrudeGeometry(arcShape, {
      depth: MAIN_12F_HEIGHT - 5.0,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.2,
      bevelThickness: 0.2,
    });
    arcGeo.rotateX(Math.PI / 2);
    arcGeo.translate(0, MAIN_12F_HEIGHT, 0);

    const arcMesh = new THREE.Mesh(arcGeo, new THREE.MeshStandardMaterial({ color: FAÇADE_PRECAST_WHITE, roughness: 0.45 }));
    arcMesh.castShadow = true;
    arcMesh.receiveShadow = true;
    group.add(arcMesh);

    // Stepped Dark Slate Roof Deck for Front 12-Story East Block
    const arcRoofGeo = new THREE.ExtrudeGeometry(arcShape, { depth: 0.8, bevelEnabled: false });
    arcRoofGeo.rotateX(Math.PI / 2);
    arcRoofGeo.translate(0, MAIN_12F_HEIGHT + 0.8, 0);
    const arcRoofMesh = new THREE.Mesh(arcRoofGeo, new THREE.MeshStandardMaterial({ color: FAÇADE_DARK_CONCRETE, roughness: 0.6 }));
    group.add(arcRoofMesh);

    // Chevron Saw-Tooth Roof Ridges & Linear Skylights across Front East Block Roof
    const ridgeMat = new THREE.MeshStandardMaterial({ color: COLOR_SKYLIGHT_FRAME, roughness: 0.5 });
    const ridgeGlassMat = new THREE.MeshStandardMaterial({
      color: COLOR_SKYLIGHT_GLASS,
      roughness: 0.2,
      emissive: isNight ? 0x0284c7 : 0x075985,
      emissiveIntensity: isNight ? 0.7 : 0.2,
    });
    for (let rx = -110.0; rx <= -88.0; rx += 4.5) {
      const ridgeBar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 26.0), ridgeMat);
      ridgeBar.position.set(rx, MAIN_12F_HEIGHT + 1.1, 245.0);
      ridgeBar.rotation.y = 0.22;
      const ridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.4, 25.0), ridgeGlassMat);
      ridgeGlass.position.set(rx, MAIN_12F_HEIGHT + 1.25, 245.0);
      ridgeGlass.rotation.y = 0.22;
      group.add(ridgeBar, ridgeGlass);
    }

    // Windows on Front 12-Story East Block Facades (Floors 1-9)
    for (let f = 1; f <= 9; f++) {
      const y = 5.0 + (f - 1) * 3.1;
      const eastWin = createBoxMesh(-84.1, -83.5, y + 0.5, y + 2.1, 240.0, 258.0, CURTAIN_GLASS, 0.25, 0.15, isNight ? COLOR_NIGHT_WINDOW : dayGlassGlow, isNight ? 0.8 : 0.25);
      const neWin = createBoxMesh(-100.0, -89.0, y + 0.5, y + 2.1, 222.0, 233.0, CURTAIN_GLASS, 0.25, 0.15, isNight ? COLOR_NIGHT_WINDOW : dayGlassGlow, isNight ? 0.8 : 0.25);
      const seWin = createBoxMesh(-100.0, -89.0, y + 0.5, y + 2.1, 258.0, 265.0, CURTAIN_GLASS, 0.25, 0.15, isNight ? COLOR_NIGHT_WINDOW : dayGlassGlow, isNight ? 0.8 : 0.25);
      group.add(eastWin, neWin, seWin);
      windows.push(
        { mesh: eastWin, nightColor: COLOR_NIGHT_WINDOW, dayColor: CURTAIN_GLASS },
        { mesh: neWin, nightColor: COLOR_NIGHT_WINDOW, dayColor: CURTAIN_GLASS },
        { mesh: seWin, nightColor: COLOR_NIGHT_WINDOW, dayColor: CURTAIN_GLASS }
      );
    }

    // Floors 10-12 (Central Library continuous panoramic glazing across front facets)
    const frontLibEast = createBoxMesh(-84.1, -83.5, libYMin, libYMax, 239.5, 258.5, LIBRARY_GLASS, 0.25, 0.15, isNight ? 0x38bdf8 : dayGlassGlow, isNight ? 0.9 : 0.25);
    const frontLibNE = createBoxMesh(-100.0, -89.0, libYMin, libYMax, 221.5, 233.5, LIBRARY_GLASS, 0.25, 0.15, isNight ? 0x38bdf8 : dayGlassGlow, isNight ? 0.9 : 0.25);
    const frontLibSE = createBoxMesh(-100.0, -89.0, libYMin, libYMax, 257.5, 265.5, LIBRARY_GLASS, 0.25, 0.15, isNight ? 0x38bdf8 : dayGlassGlow, isNight ? 0.9 : 0.25);
    group.add(frontLibEast, frontLibNE, frontLibSE);
    windows.push(
      { mesh: frontLibEast, nightColor: 0x38bdf8, dayColor: LIBRARY_GLASS },
      { mesh: frontLibNE, nightColor: 0x38bdf8, dayColor: LIBRARY_GLASS },
      { mesh: frontLibSE, nightColor: 0x38bdf8, dayColor: LIBRARY_GLASS }
    );

    // =========================================================================
    // 5. CV Main Entrances & Internal Path to NAB
    // =========================================================================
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

    // B. Internal Covered Skybridge Corridor connecting from inside CV south into NAB
    const skybridgeX = -137.0;
    const skybridgeStartZ = MAIN_SOUTH_Z;
    const skybridgeEndZ = MAIN_SOUTH_Z + 18.0;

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

    const centerX = (MAIN_MIN_X + SIDE_MAX_X) / 2;
    const centerZ = (NORTH_Z + MAIN_SOUTH_Z) / 2;

    group.userData = { name: 'CV Raman Block', feature, floors: 12 };

    return {
      group,
      windows,
      labelPos: new THREE.Vector3(centerX, MAIN_12F_HEIGHT + 6, centerZ),
      name: 'CV Raman Block',
      category: 'Academic',
      color: '#38bdf8',
      floors: 12,
    };
  }
}
