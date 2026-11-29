import * as THREE from 'three';
import { ArchitecturalMeshResult } from './MeshUtils';

/**
 * Procedural 3D Architectural Reconstruction for NAB (New Academic Block).
 * - Purpose: Academic, Labs, Faculty
 * - Stepped 3-Arc Masterplan Design:
 *   - 1st Arc (Center Crown Apex): 12 Floors (42.0m) with twin internal green lightwell courtyards
 *   - 2nd Arc (Middle Stepped Wings, West & East): 9 Floors (31.5m) with courtyards & stepped terraces
 *   - 3rd Arc (Outer Stepped Wings, West & East): 7 Floors (24.5m) with courtyards & stepped terraces
 * - Styled with V-Block's exact color palette & facade language:
 *   - Crisp off-white shear walls & floor slabs (#F8FAFC)
 *   - Warm beige vertical ribbed cladding panels (#E2D7C5)
 *   - Rich teal-blue curtain glazing (#1E6B7B) + pale mint-teal spandrels (#BFE3E3) + white mullions
 *   - Pale mint-teal stairwell atrium cores (#D1ECEC)
 *   - Dark slate plinth (#64748B) & glass-railed rooftop terraces
 */
export class NABBlockGenerator {
  static generate(feature: any, isNight: boolean): ArchitecturalMeshResult {
    const group = new THREE.Group();
    const windows: { mesh: THREE.Mesh; nightColor: number; dayColor: number }[] = [];

    // Exact V-Block Color Palette
    const COLOR_WALL_WHITE = 0xf8fafc;
    const COLOR_BEIGE_PANEL = 0xe2d7c5;
    const COLOR_TEAL_GLASS = 0x1e6b7b;
    const COLOR_MINT_SPANDREL = 0xbfe3e3;
    const COLOR_ATRIUM_MINT = 0xd1ecec;
    const COLOR_SLATE_PLINTH = 0x64748b;
    const COLOR_NIGHT_WINDOW = 0x38bdf8;
    const COLOR_ROOF_GRAVEL = 0x94a3b8;
    const COLOR_PARAPET = 0xe2e8f0;

    const floorH = 3.5;

    const wallMat = new THREE.MeshStandardMaterial({
      color: COLOR_WALL_WHITE,
      roughness: 0.55,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const beigePanelMat = new THREE.MeshStandardMaterial({
      color: COLOR_BEIGE_PANEL,
      roughness: 0.65,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    const plinthMat = new THREE.MeshStandardMaterial({
      color: COLOR_SLATE_PLINTH,
      roughness: 0.7,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: COLOR_TEAL_GLASS,
      roughness: 0.25,
      metalness: 0.15,
      emissive: isNight ? COLOR_NIGHT_WINDOW : 0x0d4a5a,
      emissiveIntensity: isNight ? 0.75 : 0.22,
      side: THREE.DoubleSide,
    });
    const mintSpandrelMat = new THREE.MeshStandardMaterial({
      color: COLOR_MINT_SPANDREL,
      roughness: 0.25,
      metalness: 0.1,
      emissive: isNight ? 0x0ea5e9 : 0x6ba6a6,
      emissiveIntensity: isNight ? 0.35 : 0.12,
      side: THREE.DoubleSide,
    });
    const atriumMintMat = new THREE.MeshStandardMaterial({
      color: COLOR_ATRIUM_MINT,
      roughness: 0.2,
      metalness: 0.12,
      transparent: true,
      opacity: 0.9,
      emissive: isNight ? 0x38bdf8 : 0x8cc7c7,
      emissiveIntensity: isNight ? 0.45 : 0.15,
      side: THREE.DoubleSide,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: COLOR_ROOF_GRAVEL,
      roughness: 0.8,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    const parapetMat = new THREE.MeshStandardMaterial({
      color: COLOR_PARAPET,
      roughness: 0.5,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    const courtGrassMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x14532d : 0x22c55e,
      roughness: 0.9,
      metalness: 0.02,
    });

    // Helper: Add V-Block curtain-wall facade band along X or Z face
    const addCurtainBand = (
      x1: number,
      x2: number,
      z1: number,
      z2: number,
      numFloors: number,
      facingAxis: 'Z' | 'X',
      outwardSign: 1 | -1
    ) => {
      const spanLen = facingAxis === 'Z' ? Math.abs(x2 - x1) : Math.abs(z2 - z1);
      if (spanLen < 3.0) return;
      const numBays = Math.max(2, Math.round(spanLen / 4.2));
      const bayLen = spanLen / numBays;

      for (let f = 0; f < numFloors; f++) {
        const yBase = f * floorH;
        const slabH = 0.42;
        const mintH = 0.65;
        const glassH = floorH - slabH - mintH;

        const slab = new THREE.Mesh(
          facingAxis === 'Z'
            ? new THREE.BoxGeometry(spanLen, slabH, 0.35)
            : new THREE.BoxGeometry(0.35, slabH, spanLen),
          wallMat
        );
        slab.position.set(
          facingAxis === 'Z' ? (x1 + x2) / 2 : (x1 + x2) / 2 + outwardSign * 0.18,
          yBase + slabH / 2,
          facingAxis === 'Z' ? (z1 + z2) / 2 + outwardSign * 0.18 : (z1 + z2) / 2
        );
        group.add(slab);

        const spandrel = new THREE.Mesh(
          facingAxis === 'Z'
            ? new THREE.BoxGeometry(spanLen - 0.4, mintH, 0.25)
            : new THREE.BoxGeometry(0.25, mintH, spanLen - 0.4),
          mintSpandrelMat
        );
        spandrel.position.set(
          facingAxis === 'Z' ? (x1 + x2) / 2 : (x1 + x2) / 2 + outwardSign * 0.08,
          yBase + slabH + mintH / 2,
          facingAxis === 'Z' ? (z1 + z2) / 2 + outwardSign * 0.08 : (z1 + z2) / 2
        );
        group.add(spandrel);

        const glass = new THREE.Mesh(
          facingAxis === 'Z'
            ? new THREE.BoxGeometry(spanLen - 0.4, glassH, 0.22)
            : new THREE.BoxGeometry(0.22, glassH, spanLen - 0.4),
          glassMat
        );
        glass.position.set(
          facingAxis === 'Z' ? (x1 + x2) / 2 : (x1 + x2) / 2 + outwardSign * 0.05,
          yBase + slabH + mintH + glassH / 2,
          facingAxis === 'Z' ? (z1 + z2) / 2 + outwardSign * 0.05 : (z1 + z2) / 2
        );
        group.add(glass);
        windows.push({ mesh: glass, nightColor: COLOR_NIGHT_WINDOW, dayColor: COLOR_TEAL_GLASS });
      }

      const totalH = numFloors * floorH;
      for (let b = 0; b <= numBays; b++) {
        const offset = b * bayLen;
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.28, totalH, 0.28), wallMat);
        if (facingAxis === 'Z') {
          mullion.position.set(Math.min(x1, x2) + offset, totalH / 2, (z1 + z2) / 2 + outwardSign * 0.18);
        } else {
          mullion.position.set((x1 + x2) / 2 + outwardSign * 0.18, totalH / 2, Math.min(z1, z2) + offset);
        }
        group.add(mullion);
      }
    };

    // Helper: Build a V-Block styled wing with optional central courtyard & glass-railed roof terrace
    const buildSteppedWing = (
      xMin: number,
      xMax: number,
      zMin: number,
      zMax: number,
      floors: number,
      courtyard?: { xMin: number; xMax: number; zMin: number; zMax: number }
    ) => {
      const w = xMax - xMin;
      const d = zMax - zMin;
      const cx = (xMin + xMax) / 2;
      const cz = (zMin + zMax) / 2;
      const h = floors * floorH;

      // Ground dark slate plinth
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 1.4, d + 0.4), plinthMat);
      plinth.position.set(cx, 0.7, cz);
      plinth.receiveShadow = true;
      group.add(plinth);

      // Main architectural mass
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      body.position.set(cx, h / 2, cz);
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      // Warm beige ribbed cladding piers on corners (matching V-Block)
      const pierW = Math.min(3.4, w * 0.14);
      const pierD = Math.min(3.4, d * 0.14);
      for (const px of [xMin + pierW / 2, xMax - pierW / 2]) {
        for (const pz of [zMin + pierD / 2, zMax - pierD / 2]) {
          const pier = new THREE.Mesh(new THREE.BoxGeometry(pierW + 0.18, h, pierD + 0.18), beigePanelMat);
          pier.position.set(px, h / 2, pz);
          group.add(pier);
        }
      }

      // Curtain-wall bands on all 4 facades between corner piers
      addCurtainBand(xMin + pierW, xMax - pierW, zMax, zMax, floors, 'Z', 1);
      addCurtainBand(xMin + pierW, xMax - pierW, zMin, zMin, floors, 'Z', -1);
      addCurtainBand(xMax, xMax, zMin + pierD, zMax - pierD, floors, 'X', 1);
      addCurtainBand(xMin, xMin, zMin + pierD, zMax - pierD, floors, 'X', -1);

      // Rooftop gravel deck + crisp white parapet + glass terrace balustrade
      const roof = new THREE.Mesh(new THREE.BoxGeometry(w - 0.8, 0.25, d - 0.8), roofMat);
      roof.position.set(cx, h + 0.12, cz);
      group.add(roof);

      const paraN = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 1.1, 0.4), parapetMat);
      paraN.position.set(cx, h + 0.55, zMin + 0.2);
      const paraS = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 1.1, 0.4), parapetMat);
      paraS.position.set(cx, h + 0.55, zMax - 0.2);
      const paraW = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.1, d), parapetMat);
      paraW.position.set(xMin + 0.2, h + 0.55, cz);
      const paraE = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.1, d), parapetMat);
      paraE.position.set(xMax - 0.2, h + 0.55, cz);
      group.add(paraN, paraS, paraW, paraE);

      // Recessed green courtyard lightwell on roof / interior
      if (courtyard) {
        const cw = courtyard.xMax - courtyard.xMin;
        const cd = courtyard.zMax - courtyard.zMin;
        const ccx = (courtyard.xMin + courtyard.xMax) / 2;
        const ccz = (courtyard.zMin + courtyard.zMax) / 2;

        const wellFrame = new THREE.Mesh(new THREE.BoxGeometry(cw + 1.0, 0.6, cd + 1.0), wallMat);
        wellFrame.position.set(ccx, h + 0.3, ccz);
        const wellGreen = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.72, cd), courtGrassMat);
        wellGreen.position.set(ccx, h + 0.36, ccz);
        group.add(wellFrame, wellGreen);
      }
    };

    // =========================================================
    // 1. 1ST ARC (CENTER CROWN APEX): 12 FLOORS (42.0m)
    // =========================================================
    buildSteppedWing(-151.4, -107.4, 282.0, 304.0, 12, {
      xMin: -145.0,
      xMax: -133.0,
      zMin: 287.0,
      zMax: 299.0,
    });
    // Second twin green courtyard lightwell inside 1st Arc
    const well2Frame = new THREE.Mesh(new THREE.BoxGeometry(13.0, 0.6, 13.0), wallMat);
    well2Frame.position.set(-119.0, 12 * floorH + 0.3, 293.0);
    const well2Green = new THREE.Mesh(new THREE.BoxGeometry(12.0, 0.72, 12.0), courtGrassMat);
    well2Green.position.set(-119.0, 12 * floorH + 0.36, 293.0);
    group.add(well2Frame, well2Green);

    // Central Pale Mint Atrium Core on 1st Arc South & North entrances
    const atriumSouth = new THREE.Mesh(new THREE.BoxGeometry(7.0, 12 * floorH, 2.2), atriumMintMat);
    atriumSouth.position.set(-129.4, (12 * floorH) / 2, 304.2);
    const atriumNorth = new THREE.Mesh(new THREE.BoxGeometry(7.0, 12 * floorH, 2.2), atriumMintMat);
    atriumNorth.position.set(-129.4, (12 * floorH) / 2, 281.8);
    group.add(atriumSouth, atriumNorth);

    // =========================================================
    // 2. 2ND ARC (MIDDLE STEPPED WINGS): 9 FLOORS (31.5m)
    // =========================================================
    buildSteppedWing(-171.4, -146.4, 296.0, 324.0, 9, {
      xMin: -165.0,
      xMax: -153.0,
      zMin: 302.0,
      zMax: 316.0,
    });
    buildSteppedWing(-112.4, -87.4, 296.0, 324.0, 9, {
      xMin: -105.0,
      xMax: -93.0,
      zMin: 302.0,
      zMax: 316.0,
    });

    // =========================================================
    // 3. 3RD ARC (OUTER STEPPED WINGS): 7 FLOORS (24.5m)
    // =========================================================
    buildSteppedWing(-191.4, -166.4, 316.0, 344.0, 7, {
      xMin: -185.0,
      xMax: -173.0,
      zMin: 322.0,
      zMax: 336.0,
    });
    buildSteppedWing(-92.4, -67.4, 316.0, 344.0, 7, {
      xMin: -85.0,
      xMax: -73.0,
      zMin: 322.0,
      zMax: 336.0,
    });

    // =========================================================
    // 4. CENTRAL DIAMOND GREEN LAWN & CV RAMAN CONNECTOR
    // =========================================================
    const diamondLawn = new THREE.Mesh(new THREE.PlaneGeometry(34.0, 34.0), courtGrassMat);
    diamondLawn.rotation.x = -Math.PI / 2;
    diamondLawn.rotation.z = Math.PI / 4;
    diamondLawn.position.set(-129.4, 0.08, 336.0);
    diamondLawn.receiveShadow = true;
    group.add(diamondLawn);

    // Elevated skybridge / covered walkway connecting NAB 1st Arc north to CV Raman Block
    const bridgeDeck = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 0.8, 14.5),
      parapetMat
    );
    bridgeDeck.position.set(-129.4, 7.2, 274.8);
    const bridgeGlass = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 2.8, 14.3),
      atriumMintMat
    );
    bridgeGlass.position.set(-129.4, 8.8, 274.8);
    group.add(bridgeDeck, bridgeGlass);

    const bldgName = feature.properties?.name || 'NAB (New Academic Block)';
    group.userData = {
      name: bldgName,
      feature,
      floors: 12,
      purpose: 'Academic, Labs, Faculty',
    };

    return {
      group,
      windows,
      labelPos: new THREE.Vector3(-129.4, 12 * floorH + 5.5, 293.0),
      name: bldgName,
      category: 'Academic',
      color: '#38bdf8',
      floors: 12,
    };
  }
}
