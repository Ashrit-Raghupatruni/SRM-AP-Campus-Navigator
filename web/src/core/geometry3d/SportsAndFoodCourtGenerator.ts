import * as THREE from 'three';

function createSignTexture(text: string, bgColor: string, textColor = '#ffffff'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
  ctx.fillStyle = textColor;
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates the Sports Complex & Food Court zone:
 * 1. Tennis Area (NW)
 * 2. Cricket Warm-Up Area (N-Center)
 * 3. 2 Volleyball Courts side by side (N-Center-East)
 * 4. 3 Cricket Practice Nets (East, below Food Court)
 * 5. Food Court with Domino's, Belgian Waffle, Paradise, Baskin Robbins, Total Fresh (NE)
 * 6. Cricket Pitch (Big Circle, Center)
 * 7. Football Ground with 8 evening/night floodlight masts (South)
 */
export class SportsAndFoodCourtGenerator {
  static generate(isNight: boolean): THREE.Group {
    const group = new THREE.Group();
    group.name = 'SportsAndFoodCourt';

    // Base coordinate center for the Sports & Food Court block (filling full block between SRM College Rd & SRM University Rd)
    const cx = 90.0;
    const cz = 265.0;

    const dirtMat = new THREE.MeshStandardMaterial({ color: 0xa1623b, roughness: 0.92 });
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x2f7d44, roughness: 0.88 });
    const whiteLineMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
    const netMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });

    // Main Sports Ground Base (fills full block width & length)
    const baseGround = new THREE.Mesh(new THREE.PlaneGeometry(138.0, 315.0), dirtMat);
    baseGround.rotation.x = -Math.PI / 2;
    baseGround.position.set(cx, 0.04, cz);
    baseGround.receiveShadow = true;
    group.add(baseGround);

    // =========================================================
    // 1. TENNIS AREA (North-West corner)
    // =========================================================
    const tennisX = cx - 48.0;
    const tennisZ = cz - 134.0;
    const tennisOuter = new THREE.Mesh(
      new THREE.PlaneGeometry(18.0, 28.0),
      new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.75 })
    );
    tennisOuter.rotation.x = -Math.PI / 2;
    tennisOuter.position.set(tennisX, 0.07, tennisZ);
    tennisOuter.receiveShadow = true;

    const tennisInner = new THREE.Mesh(
      new THREE.PlaneGeometry(11.0, 23.8),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.7 })
    );
    tennisInner.rotation.x = -Math.PI / 2;
    tennisInner.position.set(tennisX, 0.08, tennisZ);

    const tennisNet = new THREE.Mesh(new THREE.PlaneGeometry(12.0, 1.05), netMat);
    tennisNet.position.set(tennisX, 0.55, tennisZ);
    group.add(tennisOuter, tennisInner, tennisNet);

    // =========================================================
    // 2. CRICKET WARM-UP AREA (North-Center, open dirt/grass)
    // =========================================================
    const warmX = cx - 22.0;
    const warmZ = cz - 134.0;
    const warmPad = new THREE.Mesh(new THREE.PlaneGeometry(14.0, 24.0), grassMat);
    warmPad.rotation.x = -Math.PI / 2;
    warmPad.position.set(warmX, 0.06, warmZ);
    warmPad.receiveShadow = true;
    group.add(warmPad);

    // =========================================================
    // 3. VOLLEYBALL COURTS (2 courts side by side, North-Center-East)
    // =========================================================
    const vbSandMat = new THREE.MeshStandardMaterial({ color: 0xc28e5c, roughness: 0.9 });
    for (const offset of [-6.0, 6.0]) {
      const vx = cx + 8.0 + offset;
      const vz = cz - 134.0;
      const court = new THREE.Mesh(new THREE.PlaneGeometry(9.0, 18.0), vbSandMat);
      court.rotation.x = -Math.PI / 2;
      court.position.set(vx, 0.07, vz);
      court.receiveShadow = true;

      const vbNet = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 1.0), netMat);
      vbNet.position.set(vx, 1.4, vz);
      group.add(court, vbNet);
    }

    // =========================================================
    // 5. FOOD COURT (North-East corner)
    // =========================================================
    const fcX = cx + 44.0;
    const fcZ = cz - 132.0;
    const fcDeck = new THREE.Mesh(
      new THREE.BoxGeometry(26.0, 0.2, 30.0),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.8 })
    );
    fcDeck.position.set(fcX, 0.1, fcZ);
    fcDeck.receiveShadow = true;
    group.add(fcDeck);

    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.65 });
    const kioskMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
    const stalls: Array<{ label: string; color: string; dx: number; dz: number }> = [
      { label: "Domino's", color: '#006491', dx: 6.5, dz: -8.0 },
      { label: 'Belgian Waffle', color: '#78350f', dx: -6.5, dz: -8.0 },
      { label: 'Paradise', color: '#991b1b', dx: -6.5, dz: 0.0 },
      { label: 'Baskin Robbins', color: '#be185d', dx: 6.5, dz: 0.0 },
      { label: 'Total Fresh', color: '#15803d', dx: 0.0, dz: 8.5 },
    ];

    for (const stall of stalls) {
      const sx = fcX + stall.dx;
      const sz = fcZ + stall.dz;
      const kiosk = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.2, 5.2), kioskMat);
      kiosk.position.set(sx, 1.8, sz);
      kiosk.castShadow = true;
      kiosk.receiveShadow = true;

      const canopy = new THREE.Mesh(new THREE.ConeGeometry(4.6, 1.6, 4), canopyMat);
      canopy.position.set(sx, 4.2, sz);
      canopy.rotation.y = Math.PI / 4;
      canopy.castShadow = true;

      const signMat = new THREE.MeshBasicMaterial({ map: createSignTexture(stall.label, stall.color) });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.2), signMat);
      sign.position.set(sx, 3.0, sz + 2.65);

      group.add(kiosk, canopy, sign);
    }

    // =========================================================
    // 4. 3 CRICKET PRACTICE NETS (East, south of Food Court)
    // =========================================================
    const netGreenMat = new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
    });
    const pitchStripMat = new THREE.MeshStandardMaterial({ color: 0xd6bfa3, roughness: 0.85 });
    for (let i = 0; i < 3; i++) {
      const nx = cx + 42.0 + i * 4.5;
      const nz = cz - 92.0;
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 22.0), pitchStripMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(nx, 0.07, nz);

      const cage = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.5, 22.0), netGreenMat);
      cage.position.set(nx, 1.75, nz);
      group.add(strip, cage);
    }

    // =========================================================
    // BIG CIRCLE: CRICKET PITCH (Center)
    // =========================================================
    const cricketX = cx - 8.0;
    const cricketZ = cz - 52.0;
    const cricketOutfield = new THREE.Mesh(
      new THREE.CircleGeometry(46.0, 48),
      new THREE.MeshStandardMaterial({ color: 0xb47449, roughness: 0.9 })
    );
    cricketOutfield.rotation.x = -Math.PI / 2;
    cricketOutfield.position.set(cricketX, 0.06, cricketZ);
    cricketOutfield.receiveShadow = true;

    const cricketRing = new THREE.Mesh(new THREE.RingGeometry(45.2, 46.0, 48), whiteLineMat);
    cricketRing.rotation.x = -Math.PI / 2;
    cricketRing.position.set(cricketX, 0.07, cricketZ);

    const cricketPitch = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 20.0), pitchStripMat);
    cricketPitch.rotation.x = -Math.PI / 2;
    cricketPitch.position.set(cricketX, 0.08, cricketZ);
    group.add(cricketOutfield, cricketRing, cricketPitch);

    // =========================================================
    // FOOTBALL GROUND + 8 EVENING/NIGHT FLOODLIGHTS (South)
    // =========================================================
    const fbX = cx;
    const fbZ = cz + 72.0;
    const fbField = new THREE.Mesh(
      new THREE.PlaneGeometry(86.0, 126.0),
      new THREE.MeshStandardMaterial({ color: 0xb47449, roughness: 0.9 })
    );
    fbField.rotation.x = -Math.PI / 2;
    fbField.position.set(fbX, 0.06, fbZ);
    fbField.receiveShadow = true;

    const fbCenterCircle = new THREE.Mesh(new THREE.RingGeometry(11.5, 12.0, 36), whiteLineMat);
    fbCenterCircle.rotation.x = -Math.PI / 2;
    fbCenterCircle.position.set(fbX, 0.07, fbZ);

    const fbHalfLine = new THREE.Mesh(new THREE.PlaneGeometry(84.0, 0.45), whiteLineMat);
    fbHalfLine.rotation.x = -Math.PI / 2;
    fbHalfLine.position.set(fbX, 0.07, fbZ);
    group.add(fbField, fbCenterCircle, fbHalfLine);

    // 8 Floodlight Masts (4 West, 4 East) aimed inward toward the Football Ground
    const mastMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.35 });
    const floodHeadMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0xffffff : 0x94a3b8,
      emissive: 0xfffbeb,
      emissiveIntensity: isNight ? 2.4 : 0.0,
    });

    for (const side of [-1, 1]) {
      for (const dz of [-50.0, -16.0, 18.0, 52.0]) {
        const mx = fbX + side * 46.0;
        const mz = fbZ + dz;
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.35, 16.0, 8), mastMat);
        mast.position.set(mx, 8.0, mz);
        mast.castShadow = true;

        const head = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.0, 0.5), floodHeadMat);
        head.position.set(mx - side * 0.6, 16.0, mz);
        head.lookAt(fbX, 0.0, fbZ);
        group.add(mast, head);

        if (isNight) {
          const spot = new THREE.SpotLight(0xfff7ed, 90.0, 85.0, Math.PI / 3.2, 0.5, 1.2);
          spot.position.set(mx - side * 0.8, 15.8, mz);
          spot.target.position.set(fbX, 0.0, fbZ + dz * 0.4);
          group.add(spot, spot.target);
        }
      }
    }

    return group;
  }
}
