import * as THREE from 'three';
import { ArchitecturalMeshResult, createBoxMesh } from './MeshUtils';
import { latLngToLocal } from '../geo';

/**
 * Procedural 3D Architectural Reconstruction for Academic Pavilions:
 * - V-Block (Vikram Sarabhai Block): 6-story West Wing + Pale Mint Atrium Core + 4-story Stepped East Wing w/ Rooftop Terrace
 * - Homi J. Bhabha Block: 5-story Main Volume + Central Taupe Tiled End Core + Recessed 6th-Floor Glass Penthouse
 * - X-Lab, JC Bose Block, Office: Modern Academic Pavilions
 */
export class AcademicPavilionGenerator {
  static generate(
    feature: any,
    isNight: boolean,
    buildingType: 'v_block' | 'homi_bhabha' | 'x_lab' | 'jc_bose' | 'office' | 'nab' = 'v_block'
  ): ArchitecturalMeshResult {
    const group = new THREE.Group();
    const windows: { mesh: THREE.Mesh; nightColor: number; dayColor: number }[] = [];

    // Authentic Color Palette matching the 4 reference 3D architectural renders
    const COLOR_WALL_WHITE = 0xf8fafc;     // Crisp off-white shear walls & slabs
    const COLOR_BEIGE_PANEL = 0xe2d7c5;    // Warm beige/sandstone vertical ribbed panels
    const COLOR_TEAL_GLASS = 0x1e6b7b;     // Rich teal-blue curtain glazing (non-black)
    const COLOR_MINT_SPANDREL = 0xbfe3e3;  // Pale mint-teal glass spandrel band
    const COLOR_ATRIUM_MINT = 0xd1ecec;    // Pale mint-teal stairwell atrium glass
    const COLOR_TAUPE_STONE = 0x8b8378;    // Central taupe tiled stone core (Homi Bhabha end wall)
    const COLOR_SLATE_PLINTH = 0x64748b;   // Dark grey slate ground plinth
    const COLOR_NIGHT_WINDOW = 0x38bdf8;   // Sky-blue night glow
    const COLOR_ROOF_GRAVEL = 0x94a3b8;    // Rooftop gravel deck
    const COLOR_PARAPET = 0xe2e8f0;        // Perimeter parapet edge

    let levels = 6;
    let bldgName = 'Academic Pavilion';
    if (buildingType === 'x_lab') {
      levels = 7;
      bldgName = 'X-Lab';
    } else if (buildingType === 'nab') {
      levels = 5;
      bldgName = 'NAB (New Academic Block)';
    } else if (buildingType === 'jc_bose') {
      levels = 5;
      bldgName = 'JC Bose Block';
    } else if (buildingType === 'v_block') {
      levels = 6;
      bldgName = 'V Block';
    } else if (buildingType === 'homi_bhabha') {
      levels = 5;
      bldgName = 'Homi J Bhabha Block';
    } else if (buildingType === 'office') {
      levels = 2;
      bldgName = 'Office';
    }
    if (feature.properties?.name) {
      bldgName = feature.properties.name;
    }

    const coords: [number, number][] = feature.geometry?.coordinates?.[0] || [];
    if (coords.length < 3) {
      return {
        group,
        windows,
        floors: levels,
        name: bldgName,
        category: 'Academic',
        color: '#38bdf8',
        labelPos: new THREE.Vector3(0, 20, 0),
      };
    }

    const localPts: { x: number; z: number }[] = [];
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    let sumX = 0, sumZ = 0;

    for (let i = 0; i < coords.length; i++) {
      const [lng, lat] = coords[i];
      const p = latLngToLocal(lat, lng);
      localPts.push(p);
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z);
      maxZ = Math.max(maxZ, p.z);
      sumX += p.x;
      sumZ += p.z;
    }

    const centerX = sumX / localPts.length;
    const centerZ = sumZ / localPts.length;
    const widthX = maxX - minX;
    const depthZ = maxZ - minZ;
    const floorH = 3.6;

    // Shared Materials (low metalness + subtle daytime emissive so teal glass NEVER renders black)
    const wallMat = new THREE.MeshStandardMaterial({
      color: COLOR_WALL_WHITE,
      roughness: 0.55,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    const beigeMat = new THREE.MeshStandardMaterial({
      color: COLOR_BEIGE_PANEL,
      roughness: 0.65,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    const plinthMat = new THREE.MeshStandardMaterial({
      color: COLOR_SLATE_PLINTH,
      roughness: 0.7,
      metalness: 0.08,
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
    const taupeStoneMat = new THREE.MeshStandardMaterial({
      color: COLOR_TAUPE_STONE,
      roughness: 0.75,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: COLOR_ROOF_GRAVEL,
      roughness: 0.8,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });

    // Helper: Build a crisp curtain-wall facade band with teal glass + pale mint spandrel + white mullions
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
      const numBays = Math.max(2, Math.round(spanLen / 4.2));
      const bayLen = spanLen / numBays;

      for (let f = 0; f < numFloors; f++) {
        const yBase = f * floorH;
        const slabH = 0.42;
        const mintH = 0.65;
        const glassH = floorH - slabH - mintH;

        // White horizontal floor band
        const slab = new THREE.Mesh(
          facingAxis === 'Z'
            ? new THREE.BoxGeometry(spanLen, slabH, 0.35)
            : new THREE.BoxGeometry(0.35, slabH, spanLen),
          wallMat
        );
        slab.position.set(
          facingAxis === 'Z' ? (x1 + x2) / 2 : x1 + outwardSign * 0.05,
          yBase + slabH / 2,
          facingAxis === 'Z' ? z1 + outwardSign * 0.05 : (z1 + z2) / 2
        );
        group.add(slab);

        // Pale mint-teal spandrel glass
        const mint = new THREE.Mesh(
          facingAxis === 'Z'
            ? new THREE.BoxGeometry(spanLen * 0.98, mintH, 0.22)
            : new THREE.BoxGeometry(0.22, mintH, spanLen * 0.98),
          mintSpandrelMat
        );
        mint.position.set(
          facingAxis === 'Z' ? (x1 + x2) / 2 : x1,
          yBase + slabH + mintH / 2,
          facingAxis === 'Z' ? z1 : (z1 + z2) / 2
        );
        group.add(mint);

        // Teal-blue upper curtain glass
        const glass = new THREE.Mesh(
          facingAxis === 'Z'
            ? new THREE.BoxGeometry(spanLen * 0.98, glassH, 0.22)
            : new THREE.BoxGeometry(0.22, glassH, spanLen * 0.98),
          glassMat
        );
        glass.position.set(
          facingAxis === 'Z' ? (x1 + x2) / 2 : x1,
          yBase + slabH + mintH + glassH / 2,
          facingAxis === 'Z' ? z1 : (z1 + z2) / 2
        );
        group.add(glass);
        windows.push({ mesh: glass, nightColor: COLOR_NIGHT_WINDOW, dayColor: COLOR_TEAL_GLASS });
      }

      // Vertical white mullions
      const totalH = numFloors * floorH;
      for (let b = 0; b <= numBays; b++) {
        const mullion = new THREE.Mesh(
          facingAxis === 'Z'
            ? new THREE.BoxGeometry(0.18, totalH, 0.38)
            : new THREE.BoxGeometry(0.38, totalH, 0.18),
          wallMat
        );
        mullion.position.set(
          facingAxis === 'Z' ? x1 + b * bayLen : x1 + outwardSign * 0.06,
          totalH / 2,
          facingAxis === 'Z' ? z1 + outwardSign * 0.06 : z1 + b * bayLen
        );
        group.add(mullion);
      }
    };

    // =========================================================================
    // SPECIALIZED RECONSTRUCTION 1: V-BLOCK (Stepped 6F + Atrium + 4F Terrace)
    // =========================================================================
    if (buildingType === 'v_block') {
      const w6End = minX + widthX * 0.54;
      const atriumEnd = minX + widthX * 0.62;
      const h6 = 6 * floorH; // 21.6m
      const h4 = 4 * floorH; // 14.4m

      // 1. West 6-Story Main Wing
      const westBody = createBoxMesh(minX, w6End, 0, h6, minZ, maxZ, COLOR_WALL_WHITE, 0.55, 0.05);
      const westRoof = createBoxMesh(minX + 0.5, w6End - 0.5, h6, h6 + 0.2, minZ + 0.5, maxZ - 0.5, COLOR_ROOF_GRAVEL, 0.8);
      // Dark grey slate plinth on West & South/North ends
      const westPlinth = createBoxMesh(minX - 0.15, w6End + 0.1, 0, 2.8, minZ - 0.15, maxZ + 0.15, COLOR_SLATE_PLINTH, 0.7);
      group.add(westPlinth, westBody, westRoof);

      // Warm beige ribbed panel bays + teal-blue glass bays on South & North facades of 6F wing
      const wingW = w6End - minX;
      const segs = 5;
      const segW = wingW / segs;
      for (let s = 0; s < segs; s++) {
        const sx1 = minX + s * segW;
        const sx2 = sx1 + segW;
        const isBeige = s === 0 || s === 4;
        for (const zFace of [maxZ + 0.12, minZ - 0.12]) {
          const sign: 1 | -1 = zFace > centerZ ? 1 : -1;
          if (isBeige) {
            const panel = new THREE.Mesh(new THREE.BoxGeometry(segW, h6 - 2.8, 0.28), beigeMat);
            panel.position.set((sx1 + sx2) / 2, 2.8 + (h6 - 2.8) / 2, zFace);
            group.add(panel);
          } else {
            addCurtainBand(sx1 + 0.3, sx2 - 0.3, zFace, zFace, 6, 'Z', sign);
          }
        }
      }
      // West End Wall (Image 2): White shear flanks + central 3-bay teal curtain grid
      addCurtainBand(minX - 0.12, minX - 0.12, minZ + depthZ * 0.2, maxZ - depthZ * 0.2, 6, 'X', -1);

      // 2. Central Pale Mint-Teal Glazed Atrium / Stairwell Core (Images 1, 2, 4, 5)
      const atriumCore = new THREE.Mesh(
        new THREE.BoxGeometry(atriumEnd - w6End, h6 + 0.4, depthZ + 0.4),
        atriumMintMat
      );
      atriumCore.position.set((w6End + atriumEnd) / 2, (h6 + 0.4) / 2, centerZ);
      group.add(atriumCore);
      windows.push({ mesh: atriumCore, nightColor: COLOR_NIGHT_WINDOW, dayColor: COLOR_ATRIUM_MINT });

      // 3. East 4-Story Stepped Wing w/ Rooftop Terrace & Glass Railing (Images 1, 2, 4, 5)
      const eastBody = createBoxMesh(atriumEnd, maxX, 0, h4, minZ, maxZ, COLOR_WALL_WHITE, 0.55, 0.05);
      const eastRoof = createBoxMesh(atriumEnd + 0.4, maxX - 0.4, h4, h4 + 0.2, minZ + 0.4, maxZ - 0.4, COLOR_ROOF_GRAVEL, 0.8);
      group.add(eastBody, eastRoof);

      // Curtain glazing on South, North, and East courtyard faces of 4F wing
      addCurtainBand(atriumEnd + 1.2, maxX - 1.2, maxZ + 0.12, maxZ + 0.12, 4, 'Z', 1);
      addCurtainBand(atriumEnd + 1.2, maxX - 1.2, minZ - 0.12, minZ - 0.12, 4, 'Z', -1);
      addCurtainBand(maxX + 0.12, maxX + 0.12, minZ + 1.5, maxZ - 1.5, 4, 'X', 1);

      // Rooftop terrace glass safety railing on top of 4-story wing (Images 1, 4, 5)
      const railH = 1.2;
      const railS = new THREE.Mesh(new THREE.BoxGeometry(maxX - atriumEnd - 2, railH, 0.12), atriumMintMat);
      railS.position.set((atriumEnd + maxX) / 2, h4 + railH / 2, maxZ - 1.0);
      const railN = new THREE.Mesh(new THREE.BoxGeometry(maxX - atriumEnd - 2, railH, 0.12), atriumMintMat);
      railN.position.set((atriumEnd + maxX) / 2, h4 + railH / 2, minZ + 1.0);
      group.add(railS, railN);

      return {
        group,
        windows,
        floors: 6,
        name: bldgName,
        category: 'Academic',
        color: '#38bdf8',
        labelPos: new THREE.Vector3(centerX, h6 + 4.5, centerZ),
      };
    }

    // =========================================================================
    // SPECIALIZED RECONSTRUCTION 2: HOMI J. BHABHA BLOCK (5F + Recessed 6F Penthouse + Taupe End Core)
    // =========================================================================
    if (buildingType === 'homi_bhabha') {
      const h5 = 5 * floorH; // 18.0m
      const pentH = 3.6;     // Recessed 6th-floor glass penthouse (total 21.6m, well below 25.5m canopy)

      // 1. 5-Story Main Volume + Dark Grey Slate Plinth
      const mainPlinth = createBoxMesh(minX - 0.15, maxX + 0.15, 0, 2.8, minZ - 0.15, maxZ + 0.15, COLOR_SLATE_PLINTH, 0.7);
      const mainBody = createBoxMesh(minX, maxX, 0, h5, minZ, maxZ, COLOR_WALL_WHITE, 0.55, 0.05);
      const mainRoof = createBoxMesh(minX + 0.4, maxX - 0.4, h5, h5 + 0.2, minZ + 0.4, maxZ - 0.4, COLOR_ROOF_GRAVEL, 0.8);
      group.add(mainPlinth, mainBody, mainRoof);

      // 2. South & North Facades: White Shear Wing + Beige Panels + 2 Vertical Teal Window Bays (Images 1, 2, 4, 5)
      for (const zFace of [maxZ + 0.12, minZ - 0.12]) {
        const sign: 1 | -1 = zFace > centerZ ? 1 : -1;
        // Beige cladding zone on the outer 65%
        const beigePanel = new THREE.Mesh(
          new THREE.BoxGeometry(widthX * 0.65, h5 - 2.8, 0.24),
          beigeMat
        );
        beigePanel.position.set(minX + widthX * 0.63, 2.8 + (h5 - 2.8) / 2, zFace);
        group.add(beigePanel);

        // Two vertical columns of teal-blue + mint windows
        addCurtainBand(minX + widthX * 0.36, minX + widthX * 0.52, zFace + sign * 0.08, zFace + sign * 0.08, 5, 'Z', sign);
        addCurtainBand(minX + widthX * 0.72, minX + widthX * 0.88, zFace + sign * 0.08, zFace + sign * 0.08, 5, 'Z', sign);
      }

      // 3. West Courtyard Wall (facing V-Block): Full-height teal curtain glass grid
      addCurtainBand(minX - 0.12, minX - 0.12, minZ + 2.0, maxZ - 2.0, 5, 'X', -1);

      // 4. East End Wall (Image 3): Two crisp white shear wings flanking Central Taupe Tiled Stone Core
      const coreD = depthZ * 0.34;
      const taupeCore = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, h5, coreD),
        taupeStoneMat
      );
      taupeCore.position.set(maxX + 0.12, h5 / 2, centerZ);
      group.add(taupeCore);

      // Subtle mortar grid seams across the taupe stone core (Image 3)
      for (let f = 1; f < 6; f++) {
        const seam = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, coreD), wallMat);
        seam.position.set(maxX + 0.14, f * 3.0, centerZ);
        group.add(seam);
      }

      // 5. Recessed 6th-Floor Glass Penthouse (y = 18.0m to 21.6m — cleanly below 25.5m canopy)
      const insetX = 3.2;
      const insetZ = 4.0;
      const pentX1 = minX + insetX;
      const pentX2 = maxX - insetX;
      const pentZ1 = minZ + insetZ;
      const pentZ2 = maxZ - insetZ;

      const pentBody = createBoxMesh(pentX1, pentX2, h5, h5 + pentH, pentZ1, pentZ2, COLOR_TEAL_GLASS, 0.25, 0.15);
      const pentRoof = createBoxMesh(pentX1 - 0.3, pentX2 + 0.3, h5 + pentH, h5 + pentH + 0.4, pentZ1 - 0.3, pentZ2 + 0.3, COLOR_WALL_WHITE, 0.5);
      const pentSolar = createBoxMesh(pentX1 + 2, pentX2 - 2, h5 + pentH + 0.4, h5 + pentH + 0.7, pentZ1 + 3, pentZ2 - 3, 0x1e293b, 0.4);
      group.add(pentBody, pentRoof, pentSolar);
      windows.push({ mesh: pentBody, nightColor: COLOR_NIGHT_WINDOW, dayColor: COLOR_TEAL_GLASS });

      return {
        group,
        windows,
        floors: 6,
        name: bldgName,
        category: 'Academic',
        color: '#38bdf8',
        labelPos: new THREE.Vector3(centerX, h5 + pentH + 4.5, centerZ),
      };
    }

    // =========================================================================
    // GENERAL ACADEMIC PAVILIONS (X-Lab, JC Bose Block, Office)
    // =========================================================================
    const totalHeight = levels * floorH;
    const shape = new THREE.Shape();
    localPts.forEach((p, i) => {
      if (i === 0) shape.moveTo(p.x, p.z);
      else shape.lineTo(p.x, p.z);
    });

    const baseGeo = new THREE.ShapeGeometry(shape);
    baseGeo.rotateX(Math.PI / 2);
    const baseMesh = new THREE.Mesh(baseGeo, wallMat);
    baseMesh.position.y = 0.05;
    group.add(baseMesh);

    const roofGeo = new THREE.ShapeGeometry(shape);
    roofGeo.rotateX(Math.PI / 2);
    const roofMesh = new THREE.Mesh(roofGeo, roofMat);
    roofMesh.position.y = totalHeight + 0.02;
    group.add(roofMesh);

    const parapetMat = new THREE.MeshStandardMaterial({ color: COLOR_PARAPET, roughness: 0.5, side: THREE.DoubleSide });
    for (let i = 0; i < localPts.length - 1; i++) {
      const p1 = localPts[i];
      const p2 = localPts[i + 1];
      const dx = p2.x - p1.x;
      const dz = p2.z - p1.z;
      const edgeLen = Math.hypot(dx, dz);
      if (edgeLen < 0.5) continue;

      const mx = (p1.x + p2.x) / 2;
      const mz = (p1.z + p2.z) / 2;
      const angle = Math.atan2(dz, dx);

      const paraMesh = new THREE.Mesh(new THREE.BoxGeometry(edgeLen, 0.8, 0.35), parapetMat);
      paraMesh.position.set(mx, totalHeight + 0.4, mz);
      paraMesh.rotation.y = -angle;
      group.add(paraMesh);

      const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(edgeLen, totalHeight, 0.4), wallMat);
      wallMesh.position.set(mx, totalHeight / 2, mz);
      wallMesh.rotation.y = -angle;
      group.add(wallMesh);

      if (edgeLen > 12.0) {
        for (let f = 0; f < levels; f++) {
          const winMesh = new THREE.Mesh(new THREE.BoxGeometry(edgeLen * 0.85, floorH * 0.6, 0.46), glassMat);
          winMesh.position.set(mx, f * floorH + floorH * 0.55, mz);
          winMesh.rotation.y = -angle;
          group.add(winMesh);
          windows.push({ mesh: winMesh, nightColor: COLOR_NIGHT_WINDOW, dayColor: COLOR_TEAL_GLASS });
        }
      }
    }

    return {
      group,
      windows,
      floors: levels,
      name: bldgName,
      category: 'Academic',
      color: '#38bdf8',
      labelPos: new THREE.Vector3(centerX, totalHeight + 4.5, centerZ),
    };
  }
}
