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
    // 1. BASKETBALL COURT (North-South, Between Vedavathi & V-Block)
    // =========================================================================
    const courtCX = vedaB && vBlockB ? (vedaB.maxX + vBlockB.minX) / 2 : 54.5;
    const courtCZ = vedaB ? vedaB.cz : -35.8;
    const courtW = 16.0;
    const courtD = 28.0;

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

    // =========================================================================
    // 2. ROADSIDE GREEN MEDIAN WITH TREES (Beside V-Block & JC Bose)
    // =========================================================================
    const medianX = jcB ? jcB.maxX + 12.0 : 161.0;
    const medianZ = vBlockB ? vBlockB.cz + 30.0 : -115.0;
    const medianLen = 130.0;
    const medianMesh = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.16, medianLen),
      foliageLightMat
    );
    medianMesh.position.set(medianX, 0.08, medianZ);
    medianMesh.receiveShadow = true;
    group.add(medianMesh);

    for (let tz = -172.0; tz <= -58.0; tz += 12.0) {
      addTree(medianX, tz, 0.85);
    }

    // =========================================================================
    // 3. VEDAVATHI WATER FOUNTAIN WITH BIG ROCK & 6 SWIMMING DUCKS
    //    (Oval-shaped basin in front of Vedavathi Hostel, clear of Basketball Court)
    // =========================================================================
    const fountX = vedaB ? vedaB.maxX + 8.0 : 48.0;
    const fountZ = vedaB ? vedaB.maxZ + 4.0 : -4.5;
    const basinR = 4.6;

    // Oval stone basin rim
    const rimMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(basinR + 0.45, basinR + 0.55, 0.55, 32),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.7 })
    );
    rimMesh.scale.set(1.45, 1, 0.85);
    rimMesh.position.set(fountX, 0.28, fountZ);
    group.add(rimMesh);

    // Oval water surface
    const waterMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(basinR, basinR, 0.42, 32),
      new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        roughness: 0.15,
        metalness: 0.35,
        transparent: true,
        opacity: 0.85,
      })
    );
    waterMesh.scale.set(1.45, 1, 0.85);
    waterMesh.position.set(fountX, 0.32, fountZ);
    group.add(waterMesh);

    // Big central rock + water jet
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.92 });
    const bigRock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 1), rockMat);
    bigRock.scale.set(1.2, 0.9, 1.0);
    bigRock.position.set(fountX, 0.95, fountZ);
    bigRock.castShadow = true;
    group.add(bigRock);

    const waterJet = new THREE.Mesh(
      new THREE.ConeGeometry(0.45, 1.8, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
    );
    waterJet.position.set(fountX, 2.2, fountZ);
    group.add(waterJet);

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
      group.add(dGroup);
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
    // 4. ANNAPURNA MESS LAWN (Back side of Annapurna Mess)
    //    Dual sloped green grass terraces, stepped concrete sitters & paved paths
    // =========================================================================
    const messLawnCX = messB ? messB.cx - 32.0 : 42.0;
    const messLawnCZ = messB ? messB.cz : -205.0;
    const messLawn = new THREE.Mesh(
      new THREE.BoxGeometry(48.0, 0.12, 40.0),
      foliageLightMat
    );
    messLawn.position.set(messLawnCX, 0.06, messLawnCZ);
    messLawn.receiveShadow = true;
    group.add(messLawn);

    // Second raised sloped grass terrace
    const messTerrace = new THREE.Mesh(
      new THREE.BoxGeometry(22.0, 0.45, 34.0),
      foliageMat
    );
    messTerrace.position.set(messLawnCX - 11.0, 0.28, messLawnCZ);
    messTerrace.receiveShadow = true;
    group.add(messTerrace);

    // Stepped concrete amphitheater sitters
    const stepMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.75 });
    for (let s = 0; s < 5; s++) {
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(24.0, 0.32, 1.4),
        stepMat
      );
      step.position.set(messLawnCX, 0.16 + s * 0.32, messLawnCZ - 12.0 - s * 1.3);
      step.receiveShadow = true;
      group.add(step);
    }

    // Paved diagonal & cross walkways across Mess Lawn
    const walkMat = new THREE.MeshStandardMaterial({ color: 0xdfd9cc, roughness: 0.8 });
    const diagWalk = new THREE.Mesh(new THREE.BoxGeometry(42.0, 0.14, 2.8), walkMat);
    diagWalk.position.set(messLawnCX, 0.09, messLawnCZ + 4.0);
    diagWalk.rotation.y = 0.25;
    const crossWalk = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 36.0), walkMat);
    crossWalk.position.set(messLawnCX + 2.0, 0.09, messLawnCZ);
    group.add(diagWalk, crossWalk);

    for (let tz = messLawnCZ - 16; tz <= messLawnCZ + 16; tz += 8.0) {
      addTree(messLawnCX - 22, tz, 0.95);
    }
    addTree(messLawnCX + 18, messLawnCZ + 12, 1.1);

    const updateLandmarks = (timeSeconds: number) => {
      // Animate swimming ducks in smooth oval paths around the fountain rock
      for (const d of ducks) {
        const angle = timeSeconds * d.speed + d.phase;
        d.mesh.position.x = fountX + Math.cos(angle) * d.radius * 1.35;
        d.mesh.position.z = fountZ + Math.sin(angle) * d.radius * 0.78;
        d.mesh.position.y = 0.56 + Math.sin(timeSeconds * 3.0 + d.phase) * 0.03;
        d.mesh.rotation.y = -angle;
      }
      // Subtle water jet pulse
      waterJet.scale.y = 0.9 + Math.sin(timeSeconds * 6.0) * 0.12;
    };

    return { group, updateLandmarks };
  }
}
