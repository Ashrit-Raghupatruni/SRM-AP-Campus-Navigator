import * as THREE from 'three';
import { latLngToLocal } from '../geo';

export interface CampusLandmarksResult {
  group: THREE.Group;
  updateLandmarks: (timeSeconds: number) => void;
}

function getBounds(feature: any): { minX: number; maxX: number; minZ: number; maxZ: number; cx: number; cz: number } | null {
  const coords = feature?.geometry?.coordinates?.[0];
  if (!coords || coords.length === 0) return null;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [lng, lat] of coords) {
    const p = latLngToLocal(lat, lng);
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minZ = Math.min(minZ, p.z);
    maxZ = Math.max(maxZ, p.z);
  }
  return { minX, maxX, minZ, maxZ, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2 };
}

/**
 * Generates:
 * 1. Basketball Court (between Vedavathi Hostel and Academic Complex / V-Block)
 * 2. Roadside Green Median with trees & shrubs (between 2-lane roads beside V-Block & JC Bose)
 * 3. Vedavathi Water Fountain with central rock, water jet & 6 animated swimming ducks (2 white, 4 brown)
 * 4. Annapurna Mess Lawn (back side of Annapurna Mess with grass, stepped concrete stairs & paths)
 */
export class CampusLandmarksGenerator {
  static generate(isNight: boolean, buildingsGeoJSON?: any): CampusLandmarksResult {
    const group = new THREE.Group();

    const findBounds = (kw: string) => {
      const feat = buildingsGeoJSON?.features?.find((f: any) =>
        (f.properties?.name || '').toLowerCase().includes(kw)
      );
      return getBounds(feat);
    };
    const vedaB = findBounds('vedavathi');
    const vBlockB = findBounds('v block') || findBounds('vikram');
    const messB = findBounds('annapurna') || findBounds('mess');
    const jcB = findBounds('jc bose') || findBounds('bose');
    const officeB = findBounds('office');

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a3825, roughness: 0.9 });
    const foliageMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x14532d : 0x15803d,
      roughness: 0.85,
    });
    const foliageLightMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x166534 : 0x22c55e,
      roughness: 0.85,
    });

    const addTree = (x: number, z: number, scale = 1.0) => {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18 * scale, 0.26 * scale, 2.2 * scale, 7),
        trunkMat
      );
      trunk.position.set(x, 1.1 * scale, z);
      const crown = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.7 * scale, 1),
        foliageMat
      );
      crown.position.set(x, 2.9 * scale, z);
      crown.castShadow = true;
      group.add(trunk, crown);
    };

    // =========================================================================
    // 1. BASKETBALL COURT (North-South, Right of Office Building, matching Office length)
    // =========================================================================
    const courtCX = officeB ? officeB.maxX + 14.0 : (vBlockB ? vBlockB.minX - 14.0 : 68.0);
    const courtCZ = officeB ? officeB.cz : (vBlockB ? vBlockB.minZ - 22.0 : -165.0);
    const courtW = 16.0;
    const courtD = officeB ? Math.max(20.0, officeB.maxZ - officeB.minZ - 2.0) : 28.0;

    // Green perimeter apron
    const apronMesh = new THREE.Mesh(
      new THREE.BoxGeometry(courtW + 4.0, 0.08, courtD + 4.0),
      new THREE.MeshStandardMaterial({ color: isNight ? 0x14532d : 0x16a34a, roughness: 0.85 })
    );
    apronMesh.position.set(courtCX, 0.04, courtCZ);
    apronMesh.receiveShadow = true;
    group.add(apronMesh);

    // Blue/slate court playing surface
    const courtSurface = new THREE.Mesh(
      new THREE.BoxGeometry(courtW, 0.1, courtD),
      new THREE.MeshStandardMaterial({ color: isNight ? 0x1e3a5f : 0x3b6e8c, roughness: 0.75 })
    );
    courtSurface.position.set(courtCX, 0.055, courtCZ);
    courtSurface.receiveShadow = true;
    group.add(courtSurface);

    // White court markings
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const addCourtLine = (x: number, z: number, w: number, d: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lineMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.115, z);
      group.add(m);
    };
    // Outer boundary
    addCourtLine(courtCX, courtCZ - courtD / 2 + 0.2, courtW - 0.4, 0.18);
    addCourtLine(courtCX, courtCZ + courtD / 2 - 0.2, courtW - 0.4, 0.18);
    addCourtLine(courtCX - courtW / 2 + 0.2, courtCZ, 0.18, courtD - 0.4);
    addCourtLine(courtCX + courtW / 2 - 0.2, courtCZ, 0.18, courtD - 0.4);
    // Center line & circle
    addCourtLine(courtCX, courtCZ, courtW - 0.4, 0.18);
    const centerRing = new THREE.Mesh(new THREE.RingGeometry(1.7, 1.9, 24), lineMat);
    centerRing.rotation.x = -Math.PI / 2;
    centerRing.position.set(courtCX, 0.116, courtCZ);
    group.add(centerRing);

    // 2 Basketball Hoop Stanchions (North & South ends)
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6, roughness: 0.3 });
    const boardMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
    for (const side of [-1, 1]) {
      const hz = courtCZ + side * (courtD / 2 - 0.8);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 3.6, 8), poleMat);
      pole.position.set(courtCX, 1.8, hz + side * 0.6);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.1), poleMat);
      arm.position.set(courtCX, 3.3, hz + side * 0.1);
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.1, 0.1), boardMat);
      board.position.set(courtCX, 3.4, hz - side * 0.4);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 8, 16), rimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(courtCX, 3.05, hz - side * 0.72);
      group.add(pole, arm, board, rim);
    }

    // Top and bottom walkways spanning across Office and Basketball Court (extending right)
    const leftEdge = officeB ? officeB.minX - 2.0 : courtCX - 28.0;
    const rightEdge = courtCX + courtW / 2 + 12.0;
    const spanW = rightEdge - leftEdge;
    const spanCX = (leftEdge + rightEdge) / 2;
    const pathMat = new THREE.MeshStandardMaterial({ color: 0xdfd9cc, roughness: 0.8 });
    for (const zOff of [-(courtD / 2 + 3.8), courtD / 2 + 3.8]) {
      const pMesh = new THREE.Mesh(new THREE.BoxGeometry(spanW, 0.12, 2.8), pathMat);
      pMesh.position.set(spanCX, 0.06, courtCZ + zOff);
      pMesh.receiveShadow = true;
      group.add(pMesh);
    }

    // Roadside green median removed per user request.

    // =========================================================================
    // 3. VEDAVATHI WATER FOUNTAIN WITH BIG ROCK & 6 SWIMMING DUCKS
    //    (Oval-shaped basin centered in the rectangular lawn gap, rotated 90 deg CW)
    // =========================================================================
    const fountX = 16.0;
    const fountZ = -38.0;
    const basinR = 3.6;

    const fountainGroup = new THREE.Group();
    fountainGroup.position.set(fountX, 0, fountZ);
    fountainGroup.rotation.y = -Math.PI / 2; // 90 degrees clockwise around Y axis
    group.add(fountainGroup);

    // Oval stone basin rim
    const rimMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(basinR + 0.45, basinR + 0.55, 0.55, 32),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.7 })
    );
    rimMesh.scale.set(1.45, 1, 0.85);
    rimMesh.position.set(0, 0.28, 0);
    fountainGroup.add(rimMesh);

    // Oval water surface with animated ripple + Fresnel transparency shader
    const waterTimeUniform = { value: 0 };
    const waterMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: waterTimeUniform,
        uDeepColor: { value: new THREE.Color(isNight ? 0x082f49 : 0x0369a1) },
        uShallowColor: { value: new THREE.Color(isNight ? 0x0284c7 : 0x38bdf8) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPos.xyz;
          vNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        varying vec2 vUv;
        void main() {
          vec2 centered = (vUv - 0.5) * 2.0;
          float dist = length(centered);
          float rippleA = sin(dist * 24.0 - uTime * 3.8) * 0.5 + 0.5;
          float rippleB = sin(dist * 40.0 - uTime * 5.2 + 1.5) * 0.5 + 0.5;
          float wave = sin(vWorldPos.x * 3.2 + uTime * 2.4) * cos(vWorldPos.z * 3.5 - uTime * 2.1);
          vec3 n = normalize(vNormal + vec3(wave * 0.22, 0.0, (rippleA - 0.5) * 0.28));
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          vec3 sunDir = normalize(vec3(0.45, 0.82, 0.35));
          vec3 halfVec = normalize(sunDir + viewDir);
          float spec = pow(max(dot(n, halfVec), 0.0), 48.0);
          float fresnel = pow(1.0 - max(dot(viewDir, n), 0.0), 2.2);
          float foamRing = smoothstep(0.35, 0.0, abs(dist - 0.22)) * 0.45;
          vec3 skyRefl = vec3(0.68, 0.88, 1.0);
          vec3 col = mix(uDeepColor, uShallowColor, fresnel * 0.55 + rippleA * 0.30 + rippleB * 0.15);
          col = mix(col, skyRefl, fresnel * 0.55);
          col += vec3(0.95, 0.98, 1.0) * (spec * 0.9 + foamRing);
          float alpha = clamp(mix(0.48, 0.92, fresnel + foamRing * 0.5), 0.45, 0.95);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const waterMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(basinR, basinR, 0.42, 32),
      waterMat
    );
    waterMesh.scale.set(1.45, 1, 0.85);
    waterMesh.position.set(0, 0.32, 0);
    fountainGroup.add(waterMesh);

    // Big central rock + water jet
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.92 });
    const bigRock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 1), rockMat);
    bigRock.scale.set(1.2, 0.9, 1.0);
    bigRock.position.set(0, 0.95, 0);
    bigRock.castShadow = true;
    fountainGroup.add(bigRock);

    const waterJet = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 2.2, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.48, side: THREE.DoubleSide })
    );
    waterJet.position.set(0, 2.3, 0);
    fountainGroup.add(waterJet);

    // Outer spray sheath + base splash foam ring
    const waterJetOuter = new THREE.Mesh(
      new THREE.ConeGeometry(0.95, 1.9, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
    );
    waterJetOuter.position.set(0, 1.95, 0);
    fountainGroup.add(waterJetOuter);

    const splashFoam = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.85, 24),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.42, side: THREE.DoubleSide })
    );
    splashFoam.rotation.x = -Math.PI / 2;
    splashFoam.position.set(0, 0.54, 0);
    fountainGroup.add(splashFoam);

    // 6 Swimming Ducks (2 white + 4 brown/normal)
    const ducks: { mesh: THREE.Group; radius: number; speed: number; phase: number }[] = [];
    const createDuck = (isWhite: boolean) => {
      const dGroup = new THREE.Group();
      const bodyColor = isWhite ? 0xf8fafc : 0x78350f;
      const headColor = isWhite ? 0xf8fafc : 0x14532d;
      const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.6 });
      const headMat = new THREE.MeshStandardMaterial({ color: headColor, roughness: 0.5 });
      const beakMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });

      const body = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), bodyMat);
      body.scale.set(1.0, 0.75, 1.35);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), headMat);
      head.position.set(0, 0.22, 0.24);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 6), beakMat);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 0.20, 0.38);

      dGroup.add(body, head, beak);
      dGroup.position.y = 0.56;
      fountainGroup.add(dGroup);
      return dGroup;
    };

    const duckConfigs = [
      { white: true, r: 2.6, s: 0.55, p: 0.0 },
      { white: true, r: 3.3, s: 0.45, p: 2.1 },
      { white: false, r: 2.9, s: 0.50, p: 1.0 },
      { white: false, r: 3.7, s: 0.40, p: 3.2 },
      { white: false, r: 2.3, s: 0.60, p: 4.4 },
      { white: false, r: 4.0, s: 0.35, p: 5.3 },
    ];
    for (const cfg of duckConfigs) {
      ducks.push({ mesh: createDuck(cfg.white), radius: cfg.r, speed: cfg.s, phase: cfg.p });
    }

    // =========================================================================
    // 4. ANNAPURNA MESS LAWN (Exact Satellite Match)
    //    Trapezoidal lawn, curved 4-tier stepped sitters, sandstone plaza & 26 trees
    // =========================================================================
    const messLawnCX = messB ? messB.cx + 12.0 : 195.0;
    const messLawnCZ = messB ? messB.cz - 22.0 : -217.0;

    // Trapezoidal green grass lawn
    const lawnShape = new THREE.Shape();
    lawnShape.moveTo(-22, -20);
    lawnShape.lineTo(18, -20);
    lawnShape.lineTo(22, 16);
    lawnShape.lineTo(-18, 22);
    lawnShape.closePath();
    const lawnGeo = new THREE.ShapeGeometry(lawnShape);
    lawnGeo.rotateX(Math.PI / 2);
    const messLawn = new THREE.Mesh(lawnGeo, foliageLightMat);
    messLawn.position.set(messLawnCX, 0.06, messLawnCZ);
    messLawn.receiveShadow = true;
    group.add(messLawn);

    // Curved 4-tier stepped concrete amphitheater sitters at NE corner
    const stepMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.75 });
    for (let s = 0; s < 4; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(18.0 - s * 1.2, 0.35, 1.3), stepMat);
      step.position.set(messLawnCX + 10.0, 0.18 + s * 0.35, messLawnCZ - 14.0 - s * 1.2);
      step.rotation.y = -0.35;
      step.receiveShadow = true;
      group.add(step);
    }

    // Tan sandstone paved plaza & North-South walkway
    const walkMat = new THREE.MeshStandardMaterial({ color: 0xdfd9cc, roughness: 0.8 });
    const plazaPad = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.14, 14.0), walkMat);
    plazaPad.position.set(messLawnCX + 4.0, 0.09, messLawnCZ + 6.0);
    const nsWalk = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.14, 40.0), walkMat);
    nsWalk.position.set(messLawnCX - 2.0, 0.09, messLawnCZ);
    group.add(plazaPad, nsWalk);

    // Exact 14 mature shade trees along West/SW border (8 lower + 6 upper)
    for (let i = 0; i < 14; i++) {
      addTree(messLawnCX - 22.0, messLawnCZ - 18.0 + i * 3.2, 1.05);
    }
    // Exact 9 medium ornamental trees + hedge along East border (SRM University Rd)
    const hedgeMesh = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 36.0), foliageMat);
    hedgeMesh.position.set(messLawnCX + 21.0, 0.4, messLawnCZ);
    group.add(hedgeMesh);
    for (let i = 0; i < 9; i++) {
      addTree(messLawnCX + 21.0, messLawnCZ - 16.0 + i * 4.0, 0.85);
    }
    // North border hedge
    const northHedge = new THREE.Mesh(new THREE.BoxGeometry(34.0, 0.7, 1.2), foliageMat);
    northHedge.position.set(messLawnCX, 0.35, messLawnCZ - 20.0);
    group.add(northHedge);
    // Exact 3 large shade trees at SE corner of Annapurna Mess
    addTree(messLawnCX + 16.0, messLawnCZ + 22.0, 1.25);
    addTree(messLawnCX + 20.0, messLawnCZ + 24.0, 1.2);
    addTree(messLawnCX + 14.0, messLawnCZ + 26.0, 1.15);

    const updateLandmarks = (timeSeconds: number) => {
      waterTimeUniform.value = timeSeconds;
      // Animate swimming ducks in smooth oval paths around the fountain rock
      for (const d of ducks) {
        const angle = timeSeconds * d.speed + d.phase;
        d.mesh.position.x = Math.cos(angle) * d.radius * 1.15;
        d.mesh.position.z = Math.sin(angle) * d.radius * 0.68;
        d.mesh.position.y = 0.56 + Math.sin(timeSeconds * 3.0 + d.phase) * 0.03;
        d.mesh.rotation.y = -angle;
      }
      // Subtle water jet pulse
      waterJet.scale.y = 0.9 + Math.sin(timeSeconds * 6.0) * 0.12;
    };

    return { group, updateLandmarks };
  }
}
