import * as THREE from 'three';

export interface FlagAndParkingResult {
  group: THREE.Group;
  updateFlag: (timeSeconds: number) => void;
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
  const ctx = canvas.getContext('2d')!;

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

    // Small half-circle dot between spokes on inner rim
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
 * Builds:
 * 1. Flag Park (X=[-104.1, 0.35], Z=[348.81, 466.36]) with grand diagonal stone walkways,
 *    diamond nodes, stepped circular plaza, 32m flagpole, and realistic animated Indian Flag.
 * 2. South Campus Central Lawn (X=[-188, -106], Z=[372, 462]) with X-diagonal walkways.
 * 3. SRM-AP Parking Lot (X=[-274, -192], Z=[372, 462]) with paved deck, stall markings,
 *    planted tree islands, and instanced 3D parked cars.
 */
export class FlagAndParkingGenerator {
  static generate(isNight: boolean): FlagAndParkingResult {
    const group = new THREE.Group();

    const grassMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x14452f : 0x4ade80,
      roughness: 0.92,
      metalness: 0.02,
    });
    const lawnDarkMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x0f3825 : 0x22c55e,
      roughness: 0.9,
      metalness: 0.02,
    });
    const stoneWalkMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x475569 : 0xd6cbb9,
      roughness: 0.85,
      metalness: 0.05,
    });
    const plazaGraniteMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x64748b : 0xe7dfd3,
      roughness: 0.7,
      metalness: 0.08,
    });
    const parkingAsphaltMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x1e293b : 0xc7bba8,
      roughness: 0.88,
      metalness: 0.05,
    });
    const stripeMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
    });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 });
    const foliageMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x14532d : 0x15803d,
      roughness: 0.85,
    });

    const addTree = (x: number, z: number, scale = 1.0) => {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * scale, 0.34 * scale, 2.6 * scale, 7), trunkMat);
      trunk.position.set(x, 1.3 * scale, z);
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9 * scale, 1), foliageMat);
      crown.position.set(x, 3.3 * scale, z);
      crown.castShadow = true;
      group.add(trunk, crown);
    };

    // =========================================================
    // 1. FLAG PARK (X=[-104.1, 0.35], Z=[348.81, 466.36])
    // =========================================================
    const flagLawn = new THREE.Mesh(new THREE.PlaneGeometry(104.0, 116.0), grassMat);
    flagLawn.rotation.x = -Math.PI / 2;
    flagLawn.position.set(-52.0, 0.06, 407.0);
    flagLawn.receiveShadow = true;
    group.add(flagLawn);

    // Grand Diagonal Stone Promenade: Main Gate (3.5, 435) -> Flag Plaza (-66, 376) -> (-84.5, 350)
    const addWalkStrip = (x1: number, z1: number, x2: number, z2: number, width: number, y = 0.11) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const angle = Math.atan2(dz, dx);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, width), stoneWalkMat);
      strip.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
      strip.rotation.y = -angle;
      strip.receiveShadow = true;
      group.add(strip);
    };

    const spineX1 = -66.0, spineZ1 = 376.0;
    const spineX2 = 5.0, spineZ2 = 435.0;
    addWalkStrip(spineX1, spineZ1, spineX2, spineZ2, 4.6);

    // 2 Diagonal Cross-Walkways matching satellite reference
    addWalkStrip(-96.0, 424.0, -2.0, 366.0, 3.0);
    addWalkStrip(-78.0, 456.0, 4.0, 402.0, 3.0);

    // Octagonal Flag Plaza at (-66.0, 376.0)
    const plazaBorderMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 });
    const plazaBorder = new THREE.Mesh(new THREE.CylinderGeometry(20.5, 21.8, 0.42, 8), plazaBorderMat);
    plazaBorder.position.set(-66.0, 0.21, 376.0);
    plazaBorder.rotation.y = Math.PI / 8;
    plazaBorder.receiveShadow = true;
    plazaBorder.castShadow = true;
    group.add(plazaBorder);

    const plazaGrass = new THREE.Mesh(new THREE.CylinderGeometry(18.8, 18.8, 0.08, 8), grassMat);
    plazaGrass.position.set(-66.0, 0.43, 376.0);
    plazaGrass.rotation.y = Math.PI / 8;
    plazaGrass.receiveShadow = true;
    group.add(plazaGrass);

    // Interior concrete walkway grid inside the Octagonal Flag Plaza
    for (let i = 0; i < 8; i++) {
      const a1 = (i * Math.PI) / 4 + Math.PI / 8;
      const a2 = ((i + 1) * Math.PI) / 4 + Math.PI / 8;
      const rRing = 16.8;
      addWalkStrip(
        -66.0 + Math.cos(a1) * rRing,
        376.0 + Math.sin(a1) * rRing,
        -66.0 + Math.cos(a2) * rRing,
        376.0 + Math.sin(a2) * rRing,
        2.4,
        0.48
      );
    }
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 4;
      addWalkStrip(
        -66.0 - Math.cos(a) * 16.8,
        376.0 - Math.sin(a) * 16.8,
        -66.0 + Math.cos(a) * 16.8,
        376.0 + Math.sin(a) * 16.8,
        1.8,
        0.48
      );
    }

    // Sculpted low-profile green grass berms in the lawn quadrants
    for (const [bx, bz, bw, bd, brot] of [
      [-52.0, 412.0, 26.0, 12.0, 0.55],
      [-26.0, 392.0, 26.0, 12.0, 0.55],
      [-34.0, 434.0, 22.0, 10.0, 0.55],
      [-12.0, 416.0, 20.0, 10.0, 0.55],
    ] as [number, number, number, number, number][]) {
      const berm = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.75, bd), grassMat);
      berm.position.set(bx, 0.35, bz);
      berm.rotation.y = brot;
      berm.rotation.z = 0.04;
      berm.receiveShadow = true;
      group.add(berm);
    }

    // 4 Diamond Planter / Lamp-Post Islands + Flanking Paved Bays along the Central Spine
    const ringPoleMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.6 });
    const ringGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfffbeb,
      emissiveIntensity: isNight ? 1.5 : 0.4,
    });
    const diamondMat = new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.85 });

    for (const t of [0.28, 0.47, 0.66, 0.85]) {
      const ix = spineX1 + (spineX2 - spineX1) * t;
      const iz = spineZ1 + (spineZ2 - spineZ1) * t;

      // Flanking semi-circular paved bays
      const bay = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.08, 16), stoneWalkMat);
      bay.position.set(ix, 0.11, iz);
      bay.receiveShadow = true;
      group.add(bay);

      // Central diamond planter base
      const diamond = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.22, 1.7), diamondMat);
      diamond.position.set(ix, 0.22, iz);
      diamond.rotation.y = Math.PI / 4;
      diamond.castShadow = true;
      group.add(diamond);

      // Lamp post
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 7.5, 8), ringPoleMat);
      pole.position.set(ix, 3.75, iz);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.09, 8, 24), ringGlowMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(ix, 7.6, iz);
      group.add(pole, ring);
    }

    // Perimeter ornamental trees around Octagonal Plaza & Flag Park edges
    const flagTreeLeafMat = new THREE.MeshStandardMaterial({ color: 0x1e5631, roughness: 0.85 });
    const flagTreeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 });
    const addFlagTree = (tx: number, tz: number, s = 1.0) => {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.2 * s, 1.4 * s, 6), flagTreeTrunkMat);
      trunk.position.set(tx, 0.7 * s, tz);
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25 * s, 1), flagTreeLeafMat);
      crown.position.set(tx, 2.0 * s, tz);
      crown.castShadow = true;
      group.add(trunk, crown);
    };
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      addFlagTree(-66.0 + Math.cos(a) * 23.0, 376.0 + Math.sin(a) * 23.0, 0.85);
    }
    for (let i = 0; i < 6; i++) {
      addFlagTree(-40.0 + i * 7.5, 355.0 + i * 2.0, 0.9);
      addFlagTree(-2.0, 374.0 + i * 11.0, 1.05);
    }

    // Monumental Stepped Circular Flag Pedestal at (-66.0, 376.0)
    const flagX = -66.0;
    const flagZ = 376.0;
    const step1 = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.6, 0.35, 32), plazaGraniteMat);
    step1.position.set(flagX, 0.18, flagZ);
    const step2 = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.2, 0.45, 32), stoneWalkMat);
    step2.position.set(flagX, 0.52, flagZ);
    const step3 = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.5, 0.55, 32), plazaGraniteMat);
    step3.position.set(flagX, 0.95, flagZ);
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.7, 2.2, 1.8, 16),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.35 })
    );
    plinth.position.set(flagX, 2.1, flagZ);
    group.add(step1, step2, step3, plinth);

    // 32m Tapered Stainless-Steel Flagpole
    const poleHeight = 32.0;
    const poleMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.25,
      metalness: 0.75,
    });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.38, poleHeight, 16), poleMat);
    pole.position.set(flagX, 2.5 + poleHeight / 2, flagZ);
    pole.castShadow = true;

    const finial = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.85 })
    );
    finial.position.set(flagX, 2.5 + poleHeight + 0.35, flagZ);
    group.add(pole, finial);

    if (isNight) {
      const flagLight = new THREE.PointLight(0xfffbeb, 2.2, 45);
      flagLight.position.set(flagX + 3, 6.0, flagZ + 3);
      group.add(flagLight);
    }

    // Realistic Movable Indian National Flag (Tricolour)
    const flagW = 11.4;
    const flagH = 7.6;
    const flagGeo = new THREE.PlaneGeometry(flagW, flagH, 36, 18);
    // Anchor hoist edge at x = 0 so it stays pinned to the pole
    flagGeo.translate(flagW / 2 + 0.22, 0, 0);
    const posAttr = flagGeo.attributes.position as THREE.BufferAttribute;
    const basePositions = new Float32Array(posAttr.array.length);
    basePositions.set(posAttr.array);

    const flagTex = createIndianFlagTexture();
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
    flagPivot.position.set(flagX, 2.5 + poleHeight - flagH / 2 - 0.35, flagZ);
    // Default wind blowing North-West as seen in satellite shadow
    const baseWindYaw = -Math.PI * 0.72;
    flagPivot.rotation.y = baseWindYaw;
    flagPivot.add(flagMesh);
    group.add(flagPivot);

    // Ornamental trees framing Flag Park
    const flagTreeCoords: [number, number][] = [
      [-12, 365], [-26, 365], [-44, 365],
      [-14, 448], [-38, 448], [-62, 448], [-86, 448],
      [-92, 392], [-92, 420], [-14, 392],
    ];
    for (const [tx, tz] of flagTreeCoords) {
      addTree(tx, tz, 1.05);
    }

    // =========================================================
    // 2. SOUTH CAMPUS CENTRAL LAWN (X=[-188, -106], Z=[372, 462])
    // =========================================================
    const centralLawn = new THREE.Mesh(new THREE.PlaneGeometry(82.0, 90.0), lawnDarkMat);
    centralLawn.rotation.x = -Math.PI / 2;
    centralLawn.position.set(-147.0, 0.06, 417.0);
    centralLawn.receiveShadow = true;
    group.add(centralLawn);

    addWalkStrip(-184.0, 376.0, -108.0, 458.0, 2.4);
    addWalkStrip(-184.0, 458.0, -108.0, 376.0, 2.4);
    const centerNode = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.16, 16), stoneWalkMat);
    centerNode.position.set(-146.0, 0.12, 417.0);
    group.add(centerNode);
    addTree(-146.0, 417.0, 1.3);

    // =========================================================
    // 3. SRM-AP PARKING LOT (X=[-274, -192], Z=[372, 462])
    // =========================================================
    const lotShape = new THREE.Shape();
    lotShape.moveTo(-274.0, 372.0);
    lotShape.lineTo(-192.0, 372.0);
    lotShape.lineTo(-192.0, 462.0);
    lotShape.lineTo(-248.0, 462.0);
    lotShape.lineTo(-274.0, 434.0);
    lotShape.closePath();

    const lotGeo = new THREE.ShapeGeometry(lotShape);
    lotGeo.rotateX(Math.PI / 2);
    const lotMesh = new THREE.Mesh(lotGeo, parkingAsphaltMat);
    lotMesh.position.y = 0.09;
    lotMesh.receiveShadow = true;
    group.add(lotMesh);

    // White Parking Stall Markings (3 double-loaded bays)
    const rowZs = [384, 405, 426, 447];
    const lineGeo = new THREE.PlaneGeometry(0.18, 4.4);
    lineGeo.rotateX(-Math.PI / 2);
    for (const rz of rowZs) {
      for (let sx = -266; sx <= -198; sx += 3.2) {
        if (sx > -237 && sx < -229) continue; // Center driving aisle
        const line = new THREE.Mesh(lineGeo, stripeMat);
        line.position.set(sx, 0.12, rz);
        group.add(line);
      }
    }

    // Planted Green Tree Islands in Parking Lot (matching satellite islands)
    const islandGeo = new THREE.CylinderGeometry(2.3, 2.5, 0.22, 16);
    for (const iz of [394.5, 415.5, 436.5]) {
      for (const ix of [-256, -240, -224, -206]) {
        const island = new THREE.Mesh(islandGeo, grassMat);
        island.position.set(ix, 0.15, iz);
        group.add(island);
        addTree(ix, iz, 0.72);
      }
    }

    // Instanced 3D Parked Cars in Parking Lot
    const carBodyGeo = new THREE.BoxGeometry(1.9, 0.85, 3.8);
    const carCabinGeo = new THREE.BoxGeometry(1.6, 0.65, 2.0);
    const carColors = [0xf8fafc, 0x94a3b8, 0x334155, 0x1d4ed8, 0xb91c1c, 0x0f766e];
    const carSlots: { x: number; z: number; c: number }[] = [];
    for (const rz of rowZs) {
      let idx = 0;
      for (let sx = -264.4; sx <= -199.5; sx += 3.2) {
        idx++;
        if (sx > -237 && sx < -229) continue;
        // Leave realistic ~45% occupancy
        if ((idx + Math.round(rz)) % 3 === 0 || (idx * 7 + rz) % 5 === 0) {
          carSlots.push({ x: sx, z: rz, c: carColors[(idx + Math.round(rz)) % carColors.length] });
        }
      }
    }
    for (const slot of carSlots) {
      const bodyMat = new THREE.MeshStandardMaterial({ color: slot.c, roughness: 0.35, metalness: 0.45 });
      const cabinMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2, metalness: 0.3 });
      const body = new THREE.Mesh(carBodyGeo, bodyMat);
      body.position.set(slot.x, 0.55, slot.z);
      body.castShadow = true;
      const cabin = new THREE.Mesh(carCabinGeo, cabinMat);
      cabin.position.set(slot.x, 1.25, slot.z - 0.15);
      group.add(body, cabin);
    }

    // Real-time cloth & wind animation updater
    const updateFlag = (timeSeconds: number) => {
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < posAttr.count; i++) {
        const idx = i * 3;
        const bx = basePositions[idx];
        const by = basePositions[idx + 1];
        const u = Math.max(0, (bx - 0.22) / flagW); // 0 at pole, 1 at fly end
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

      // Gentle breeze direction sway
      flagPivot.rotation.y =
        baseWindYaw + Math.sin(timeSeconds * 0.42) * 0.25 + Math.cos(timeSeconds * 0.19) * 0.14;
    };

    return { group, updateFlag };
  }
}
