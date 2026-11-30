import * as THREE from 'three';
import { ArchitecturalMeshResult, createBoxMesh } from './MeshUtils';
import { latLngToLocal } from '../geo';

/**
 * Creates dynamic high-resolution texture for the authentic SRM University-AP billboard signboard:
 * - Green circular SRM Tree crest seal
 * - Bold black "SRM" header
 * - "UNIVERSITY AP"
 * - "— Amaravati —"
 * - Subtext address: "Neerukonda, Mangalagiri Mandal, Andhra Pradesh - 522502"
 */
function createSrmSignboardTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 340;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Crisp white sign background with clean border
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  // Inner border line
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, w - 32, h - 32);

  // Circular Green SRM Tree Emblem
  const emblemX = 140;
  const emblemY = 160;
  const outerR = 90;
  const innerR = 76;

  // Outer green ring
  ctx.fillStyle = '#065F46';
  ctx.beginPath();
  ctx.arc(emblemX, emblemY, outerR, 0, Math.PI * 2);
  ctx.fill();

  // White inner circle
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(emblemX, emblemY, innerR, 0, Math.PI * 2);
  ctx.fill();

  // Green inner border
  ctx.strokeStyle = '#065F46';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Center stylized Kalpavriksha (Tree of Knowledge)
  ctx.fillStyle = '#047857';
  ctx.beginPath();
  ctx.arc(emblemX, emblemY - 14, 38, 0, Math.PI * 2);
  ctx.fill();

  // Tree trunk & root base
  ctx.fillStyle = '#065F46';
  ctx.fillRect(emblemX - 6, emblemY - 4, 12, 34);
  ctx.beginPath();
  ctx.arc(emblemX, emblemY + 34, 18, Math.PI, 0);
  ctx.fill();

  // Main Typography: Bold "SRM"
  ctx.fillStyle = '#0F172A';
  ctx.font = '900 125px "Segoe UI", Roboto, Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('SRM', 270, 180);

  // Subtitle: "UNIVERSITY AP"
  ctx.fillStyle = '#1E293B';
  ctx.font = '700 52px "Segoe UI", Roboto, Arial, sans-serif';
  ctx.fillText('UNIVERSITY AP', 560, 142);

  // Location: "— Amaravati —"
  ctx.fillStyle = '#047857';
  ctx.font = 'italic 600 42px "Segoe UI", Roboto, Arial, sans-serif';
  ctx.fillText('—  Amaravati  —', 565, 198);

  // Bottom dividing rule
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(270, 222);
  ctx.lineTo(980, 222);
  ctx.stroke();

  // Fine Address Subtext
  ctx.fillStyle = '#64748B';
  ctx.font = '600 24px "Segoe UI", Roboto, Arial, sans-serif';
  ctx.fillText(
    'Neerukonda, Mangalagiri Mandal, Guntur Dist, Andhra Pradesh - 522502 | www.srmap.edu.in',
    270,
    265
  );

  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

/**
 * Procedural 3D Architectural Reconstruction for Gate 3 (East Academic Entrance).
 * Authentically matches real-world photographs (media_1796054849594_109eb8f5.jpg):
 * - Ground coordinates anchored at facilities.geojson way/1472648746 (X ≈ 224.2m, Z ≈ -100.2m)
 * - Modern Security Guardhouse Booth (3.8m x 3.0m x 3.2m) in crisp off-white concrete (#F8FAFC)
 * - Glazed observation windows looking at incoming traffic with night glow
 * - Large official "SRM UNIVERSITY AP — Amaravati" signboard billboard mounted overhead
 * - Structural concrete pillars with vertical shadow reveals + sliding blue/charcoal security gate
 * - Interlocking brick paver driveway apron in warm sandstone tone (#C89F81)
 * - Circular raised green landscape mound / roundabout framed with ornamental palm trees
 */
export class Gate3EntranceGenerator {
  static generate(facilitiesGeoJSON?: any, isNight: boolean = false): ArchitecturalMeshResult {
    const group = new THREE.Group();
    const windows: { mesh: THREE.Mesh; nightColor: number; dayColor: number }[] = [];

    // Derive Gate 3 location directly from facilities.geojson (way/1472648746)
    let gateX = 185.5;
    let gateZ = -36.3;

    if (facilitiesGeoJSON && facilitiesGeoJSON.features) {
      const gateFeat = facilitiesGeoJSON.features.find(
        (f: any) =>
          f.id === 'way/1472648746' ||
          (f.properties?.name || '').toLowerCase().includes('gate - 3') ||
          (f.properties?.name || '').toLowerCase().includes('gate 3')
      );
      if (gateFeat?.geometry?.coordinates?.[0]) {
        let sumX = 0,
          sumZ = 0,
          count = 0;
        const coords = gateFeat.geometry.coordinates[0];
        for (const [lng, lat] of coords) {
          const p = latLngToLocal(lat, lng);
          sumX += p.x;
          sumZ += p.z;
          count++;
        }
        if (count > 0) {
          gateX = sumX / count;
          gateZ = sumZ / count;
        }
      }
    }

    const GATE_X = gateX;
    const GATE_Z = gateZ;

    // Palette Constants
    const COLOR_WALL_WHITE = 0xf8fafc;
    const COLOR_CONCRETE_PILLAR = 0xe2e8f0;
    const COLOR_DARK_FRAME = 0x1e293b;
    const COLOR_GATE_STEEL = 0x334155;
    const COLOR_GATE_ACCENT = 0x2563eb;
    const COLOR_PAVER_BUFF = 0xd4a373;
    const COLOR_CURB = 0x94a3b8;
    const COLOR_GLASS = 0x38bdf8;
    const COLOR_NIGHT_GLOW = 0xfef08a;

    // =========================================================================
    // 1. Interlocking Paver Driveway Apron (Connecting perimeter road into campus)
    // =========================================================================
    const apronW = 16.0;
    const apronD = 24.0;
    const paverMat = new THREE.MeshStandardMaterial({
      color: COLOR_PAVER_BUFF,
      roughness: 0.8,
      metalness: 0.05,
    });
    const apronGeo = new THREE.PlaneGeometry(apronW, apronD);
    apronGeo.rotateX(-Math.PI / 2);
    const apronMesh = new THREE.Mesh(apronGeo, paverMat);
    apronMesh.position.set(GATE_X - 6.0, 0.06, GATE_Z);
    apronMesh.receiveShadow = true;
    group.add(apronMesh);

    // =========================================================================
    // 2. Security Guardhouse Cabin (3.8m wide x 3.0m deep x 3.2m high)
    //    Positioned on the north flank of the vehicular driveway
    // =========================================================================
    const boothW = 3.8;
    const boothD = 3.0;
    const boothH = 3.2;
    const boothX = GATE_X;
    const boothZ = GATE_Z - 6.5;

    // Guardhouse concrete plinth base
    const plinth = createBoxMesh(
      boothX - boothW / 2 - 0.2,
      boothX + boothW / 2 + 0.2,
      0,
      0.3,
      boothZ - boothD / 2 - 0.2,
      boothZ + boothD / 2 + 0.2,
      COLOR_CONCRETE_PILLAR
    );
    group.add(plinth);

    // Main Guardhouse off-white enclosure
    const boothBody = createBoxMesh(
      boothX - boothW / 2,
      boothX + boothW / 2,
      0.3,
      boothH,
      boothZ - boothD / 2,
      boothZ + boothD / 2,
      COLOR_WALL_WHITE,
      0.5,
      0.08
    );
    group.add(boothBody);

    // Parapet roof coping slab
    const roofSlab = createBoxMesh(
      boothX - boothW / 2 - 0.3,
      boothX + boothW / 2 + 0.3,
      boothH,
      boothH + 0.35,
      boothZ - boothD / 2 - 0.3,
      boothZ + boothD / 2 + 0.3,
      COLOR_CONCRETE_PILLAR,
      0.4,
      0.1
    );
    group.add(roofSlab);

    // Glazed observation windows on West (traffic facing), South & East facades
    const winWest = createBoxMesh(
      boothX - boothW / 2 - 0.08,
      boothX - boothW / 2 + 0.08,
      1.1,
      2.5,
      boothZ - 1.0,
      boothZ + 1.0,
      COLOR_GLASS,
      0.2,
      0.8,
      isNight ? COLOR_NIGHT_GLOW : 0x000000,
      isNight ? 0.9 : 0.0
    );
    const winSouth = createBoxMesh(
      boothX - 1.2,
      boothX + 1.2,
      1.1,
      2.5,
      boothZ + boothD / 2 - 0.08,
      boothZ + boothD / 2 + 0.08,
      COLOR_GLASS,
      0.2,
      0.8,
      isNight ? COLOR_NIGHT_GLOW : 0x000000,
      isNight ? 0.9 : 0.0
    );
    group.add(winWest, winSouth);
    windows.push(
      { mesh: winWest, nightColor: COLOR_NIGHT_GLOW, dayColor: COLOR_GLASS },
      { mesh: winSouth, nightColor: COLOR_NIGHT_GLOW, dayColor: COLOR_GLASS }
    );

    // Dark window framing profiles
    const frameWest = createBoxMesh(
      boothX - boothW / 2 - 0.12,
      boothX - boothW / 2 + 0.12,
      1.0,
      2.6,
      boothZ - 1.1,
      boothZ + 1.1,
      COLOR_DARK_FRAME
    );
    group.add(frameWest);

    // =========================================================================
    // 3. Prominent Official "SRM UNIVERSITY AP — Amaravati" Signboard
    //    Mounted directly over the guardhouse & entrance gate wall
    // =========================================================================
    const signW = 5.6;
    const signH = 1.9;
    const signY = boothH + 0.4 + signH / 2;

    const signGeo = new THREE.BoxGeometry(0.22, signH, signW);
    const signTexture = createSrmSignboardTexture();
    const signMatFront = new THREE.MeshStandardMaterial({
      map: signTexture,
      roughness: 0.35,
      metalness: 0.1,
      emissive: isNight ? 0xffffff : 0x111111,
      emissiveMap: signTexture,
      emissiveIntensity: isNight ? 0.85 : 0.05,
    });
    const signMatBack = new THREE.MeshStandardMaterial({ color: COLOR_WALL_WHITE, roughness: 0.5 });

    // Multi-material box: face looking West towards campus approach (Index 1)
    const signMesh = new THREE.Mesh(signGeo, [
      signMatBack,  // +X (East/Outside)
      signMatFront, // -X (West/Campus approach)
      signMatBack,  // +Y (Top)
      signMatBack,  // -Y (Bottom)
      signMatBack,  // +Z
      signMatBack,  // -Z
    ]);
    signMesh.position.set(boothX - 0.2, signY, boothZ);
    signMesh.castShadow = true;
    group.add(signMesh);

    // Steel support frame beneath signboard
    for (const sz of [-1.8, 1.8]) {
      const post = createBoxMesh(
        boothX - 0.3,
        boothX - 0.1,
        boothH,
        boothH + 0.5,
        boothZ + sz - 0.1,
        boothZ + sz + 0.1,
        COLOR_DARK_FRAME
      );
      group.add(post);
    }

    // Signboard overhead downlight spotlights for night illumination
    if (isNight) {
      const signLight = new THREE.PointLight(0xfffbeb, 2.5, 25);
      signLight.position.set(boothX - 2.2, signY + 0.8, boothZ);
      group.add(signLight);

      const interiorLight = new THREE.PointLight(0xfef08a, 1.8, 12);
      interiorLight.position.set(boothX, 2.0, boothZ);
      group.add(interiorLight);
    }

    // =========================================================================
    // 4. White Concrete Gate Pillars & Sliding Steel Security Gate
    // =========================================================================
    // Pillar A (North of gate opening, adjacent to guardhouse)
    const pillarNorth = createBoxMesh(
      GATE_X - 0.5,
      GATE_X + 0.5,
      0,
      3.6,
      GATE_Z - 4.6,
      GATE_Z - 3.7,
      COLOR_CONCRETE_PILLAR
    );
    // Vertical shadow reveal accent groove on Pillar A
    const grooveNorth = createBoxMesh(
      GATE_X - 0.55,
      GATE_X - 0.45,
      0.4,
      3.2,
      GATE_Z - 4.25,
      GATE_Z - 4.05,
      COLOR_DARK_FRAME
    );

    // Pillar B (South of gate opening)
    const pillarSouth = createBoxMesh(
      GATE_X - 0.5,
      GATE_X + 0.5,
      0,
      3.6,
      GATE_Z + 4.2,
      GATE_Z + 5.1,
      COLOR_CONCRETE_PILLAR
    );
    const grooveSouth = createBoxMesh(
      GATE_X - 0.55,
      GATE_X - 0.45,
      0.4,
      3.2,
      GATE_Z + 4.55,
      GATE_Z + 4.75,
      COLOR_DARK_FRAME
    );
    group.add(pillarNorth, grooveNorth, pillarSouth, grooveSouth);

    // Sliding Steel Vehicular Gate (Horizontal Blue/Charcoal Louvers)
    const gateFrame = createBoxMesh(
      GATE_X - 0.1,
      GATE_X + 0.1,
      0.2,
      2.6,
      GATE_Z - 3.7,
      GATE_Z + 3.2,
      COLOR_GATE_STEEL
    );
    group.add(gateFrame);

    // Horizontal Steel Slat Louvers across the gate
    for (let gy = 0.5; gy <= 2.4; gy += 0.28) {
      const slat = createBoxMesh(
        GATE_X - 0.08,
        GATE_X + 0.08,
        gy,
        gy + 0.14,
        GATE_Z - 3.6,
        GATE_Z + 3.1,
        COLOR_GATE_ACCENT,
        0.4,
        0.2
      );
      group.add(slat);
    }

    // Pedestrian Wicket Gate (Beside south pillar)
    const wicketGate = createBoxMesh(
      GATE_X - 0.08,
      GATE_X + 0.08,
      0.2,
      2.4,
      GATE_Z + 3.3,
      GATE_Z + 4.1,
      COLOR_GATE_STEEL
    );
    group.add(wicketGate);

    // Flanking Compound Boundary Walls
    const wallNorth = createBoxMesh(
      GATE_X - 0.25,
      GATE_X + 0.25,
      0,
      2.0,
      GATE_Z - 12.0,
      GATE_Z - 4.6,
      COLOR_WALL_WHITE
    );
    const wallSouth = createBoxMesh(
      GATE_X - 0.25,
      GATE_X + 0.25,
      0,
      2.0,
      GATE_Z + 5.1,
      GATE_Z + 14.0,
      COLOR_WALL_WHITE
    );
    group.add(wallNorth, wallSouth);

    // =========================================================================
    // 5. Central Raised Green Landscape Mound / Roundabout
    //    Positioned directly inside the gate driveway welcoming campus traffic
    // =========================================================================
    const moundX = GATE_X - 12.0;
    const moundZ = GATE_Z;
    const moundRadius = 4.2;

    // Granite curb ring
    const curbGeo = new THREE.CylinderGeometry(moundRadius + 0.35, moundRadius + 0.45, 0.45, 32);
    const curbMat = new THREE.MeshStandardMaterial({ color: COLOR_CURB, roughness: 0.7 });
    const curbMesh = new THREE.Mesh(curbGeo, curbMat);
    curbMesh.position.set(moundX, 0.22, moundZ);
    group.add(curbMesh);

    // Raised green grass dome
    const grassMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x14532d : 0x22c55e,
      roughness: 0.9,
    });
    const moundGeo = new THREE.SphereGeometry(moundRadius, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.32);
    const moundMesh = new THREE.Mesh(moundGeo, grassMat);
    moundMesh.position.set(moundX, -2.4, moundZ);
    group.add(moundMesh);

    // Ornamental Palms on the Landscape Mound
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
    const crownMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x14532d : 0x15803d,
      roughness: 0.8,
    });

    const palmOffsets: [number, number, number][] = [
      [0, 0, 4.5],
      [-1.8, -1.5, 3.8],
      [1.8, 1.2, 3.6],
      [-1.2, 1.8, 3.4],
    ];

    for (const [ox, oz, h] of palmOffsets) {
      const px = moundX + ox;
      const pz = moundZ + oz;

      const trunkGeo = new THREE.CylinderGeometry(0.18, 0.26, h, 8);
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.set(px, h / 2 + 0.4, pz);
      trunk.castShadow = true;

      const crownGeo = new THREE.SphereGeometry(1.4, 10, 8);
      crownGeo.scale(1.3, 0.7, 1.3);
      const crown = new THREE.Mesh(crownGeo, crownMat);
      crown.position.set(px, h + 0.4, pz);
      crown.castShadow = true;

      group.add(trunk, crown);
    }

    group.userData = { name: 'Gate 3 (East Academic Entrance)', floors: 1 };

    return {
      group,
      windows,
      labelPos: new THREE.Vector3(GATE_X, 8.5, GATE_Z),
      name: 'Gate 3 (East Academic Entrance)',
      category: 'Gate',
      color: '#10b981',
      floors: 1,
    };
  }
}
