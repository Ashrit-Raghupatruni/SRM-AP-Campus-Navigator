import * as THREE from 'three';
import { ArchitecturalMeshResult, createBoxMesh } from './MeshUtils';
import { latLngToLocal } from '../geo';

/**
 * Generates procedural circular SRM University-AP Gold Emblem + "SRM" lettering texture.
 */
function createSrmEmblemTexture(withText = true): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = withText ? size * 0.40 : size / 2;
  const r = withText ? 62 : 96;

  // Outer gold ring
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#d4af37';
  ctx.stroke();

  // Inner gold ring + crest mark
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#facc15';
  ctx.stroke();

  ctx.fillStyle = '#fde68a';
  ctx.font = `bold ${withText ? 26 : 38}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SRM', cx, cy);

  if (withText) {
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 46px Inter, Arial, sans-serif';
    ctx.fillText('SRM', cx, size * 0.80);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural 3D Architectural Reconstruction for Gate 1 (New SRM University-AP Main Entrance).
 * Matches the modern Gate 1 landmark on SRM College Rd (X ≈ 14.0, Z ≈ 452.0):
 * - Asymmetric 22m stepped dark-charcoal tower spire with gold SRM emblem & lettering
 * - Wide 38m sweeping canopy with metallic silver fascia & warm teak-wood soffit underside
 * - Fluted cream limestone outer piers with vertical joint grooves
 * - Central glazed security guardhouse & inner concrete piers
 * - Left & right dark metallic sliding security gates across entry/exit lanes
 * - Foreground SRM monument sign & red/green ornamental planter
 */
export class Gate1EntranceGenerator {
  static generate(isNight = false, facilitiesGeoJSON?: any): ArchitecturalMeshResult {
    const group = new THREE.Group();
    const windows: { mesh: THREE.Mesh; nightColor: number; dayColor: number }[] = [];

    const COLOR_TOWER_CHARCOAL = 0x2b3440;
    const COLOR_TOWER_ACCENT = 0x1e2530;
    const COLOR_FASCIA_SILVER = 0xe2e8f0;
    const COLOR_WOOD_SOFFIT = 0x5c3a21;
    const COLOR_LIMESTONE = 0xe5dec9;
    const COLOR_LIMESTONE_GROOVE = 0xc7bea6;
    const COLOR_CABIN_SLATE = 0x1e293b;
    const COLOR_GATE_METAL = 0x334155;
    const COLOR_GLASS = 0x1e6b7b;
    const COLOR_NIGHT_WINDOW = 0x38bdf8;

    let gateX = 14.0;
    let gateZ = 452.0;

    if (facilitiesGeoJSON && facilitiesGeoJSON.features) {
      const gateFeature = facilitiesGeoJSON.features.find(
        (f: any) =>
          f.id === 'way/1472648751' ||
          (f.properties?.office === 'security' && f.geometry?.coordinates?.[0]?.[0]?.[1] < 16.4605)
      );
      if (gateFeature?.geometry?.coordinates?.[0]) {
        let sumX = 0,
          sumZ = 0,
          count = 0;
        for (const [lng, lat] of gateFeature.geometry.coordinates[0]) {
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

    // 1. Asymmetric Stepped Charcoal Tower Spire (~22m tall)
    const spireMat = new THREE.MeshStandardMaterial({
      color: COLOR_TOWER_CHARCOAL,
      roughness: 0.45,
      metalness: 0.25,
    });
    const spireAccentMat = new THREE.MeshStandardMaterial({
      color: COLOR_TOWER_ACCENT,
      roughness: 0.4,
      metalness: 0.3,
    });

    // Extruded stepped-angle spire profile (viewed from South/North)
    const spireShape = new THREE.Shape();
    spireShape.moveTo(-2.6, 6.2);
    spireShape.lineTo(-2.6, 15.8);
    spireShape.lineTo(-0.3, 18.2);
    spireShape.lineTo(-0.3, 22.4);
    spireShape.lineTo(2.4, 20.0);
    spireShape.lineTo(2.4, 6.2);
    spireShape.closePath();

    const spireGeo = new THREE.ExtrudeGeometry(spireShape, {
      depth: 3.4,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.12,
      bevelThickness: 0.12,
    });
    spireGeo.translate(0, 0, -1.7);
    const spireMesh = new THREE.Mesh(spireGeo, spireMat);
    spireMesh.position.set(GATE_X, 0, GATE_Z);
    spireMesh.castShadow = true;
    group.add(spireMesh);

    // Subtle vertical rib on spire front/back
    const spireRib = new THREE.Mesh(new THREE.BoxGeometry(0.45, 11.5, 3.7), spireAccentMat);
    spireRib.position.set(GATE_X - 0.35, 12.2, GATE_Z);
    group.add(spireRib);

    // Gold SRM Emblem + "SRM" lettering plates on South & North spire faces
    const emblemTex = createSrmEmblemTexture(true);
    const emblemMat = new THREE.MeshStandardMaterial({
      map: emblemTex,
      transparent: true,
      roughness: 0.35,
      metalness: 0.4,
      emissive: isNight ? 0x78350f : 0x000000,
      emissiveIntensity: isNight ? 0.55 : 0.0,
    });
    const emblemSouth = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5), emblemMat);
    emblemSouth.position.set(GATE_X + 1.05, 18.8, GATE_Z + 1.85);
    const emblemNorth = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5), emblemMat);
    emblemNorth.position.set(GATE_X + 1.05, 18.8, GATE_Z - 1.85);
    emblemNorth.rotation.y = Math.PI;
    group.add(emblemSouth, emblemNorth);

    // 2. Wide 38m Sweeping Canopy with Silver Fascia & Warm Wood Soffit Underside
    const canopyW = 38.0;
    const canopyD = 11.5;
    const canopyY = 6.2;

    const fasciaMat = new THREE.MeshStandardMaterial({
      color: COLOR_FASCIA_SILVER,
      roughness: 0.32,
      metalness: 0.35,
    });
    const soffitMat = new THREE.MeshStandardMaterial({
      color: COLOR_WOOD_SOFFIT,
      roughness: 0.65,
      metalness: 0.08,
    });

    const canopyTop = new THREE.Mesh(new THREE.BoxGeometry(canopyW, 0.85, canopyD), fasciaMat);
    canopyTop.position.set(GATE_X, canopyY + 0.55, GATE_Z);
    canopyTop.castShadow = true;

    const canopySoffit = new THREE.Mesh(new THREE.BoxGeometry(canopyW - 0.6, 0.35, canopyD - 0.6), soffitMat);
    canopySoffit.position.set(GATE_X, canopyY, GATE_Z);
    group.add(canopyTop, canopySoffit);

    // 3. Fluted Cream Limestone Outer Piers (Left & Right) + Inner Concrete Piers
    const stoneMat = new THREE.MeshStandardMaterial({
      color: COLOR_LIMESTONE,
      roughness: 0.72,
      metalness: 0.04,
    });
    const grooveMat = new THREE.MeshStandardMaterial({
      color: COLOR_LIMESTONE_GROOVE,
      roughness: 0.8,
      metalness: 0.04,
    });

    for (const side of [-1, 1]) {
      const pierX = GATE_X + side * 14.5;
      const pier = new THREE.Mesh(new THREE.BoxGeometry(5.2, canopyY, 4.4), stoneMat);
      pier.position.set(pierX, canopyY / 2, GATE_Z);
      pier.castShadow = true;
      pier.receiveShadow = true;
      group.add(pier);

      // Vertical architectural stone joint grooves
      for (const gx of [-1.6, 0, 1.6]) {
        const groove = new THREE.Mesh(new THREE.BoxGeometry(0.14, canopyY - 0.2, 4.5), grooveMat);
        groove.position.set(pierX + gx, canopyY / 2, GATE_Z);
        group.add(groove);
      }

      // Inner structural piers flanking the central guardhouse
      const innerPier = new THREE.Mesh(new THREE.BoxGeometry(1.5, canopyY, 3.6), spireMat);
      innerPier.position.set(GATE_X + side * 4.8, canopyY / 2, GATE_Z);
      innerPier.castShadow = true;
      group.add(innerPier);

      // Sleek metallic sliding security gates across entry & exit lanes
      const gateFrame = new THREE.Mesh(
        new THREE.BoxGeometry(7.2, 1.85, 0.18),
        new THREE.MeshStandardMaterial({ color: COLOR_GATE_METAL, roughness: 0.4, metalness: 0.65 })
      );
      gateFrame.position.set(GATE_X + side * 8.9, 0.95, GATE_Z + 0.5);
      group.add(gateFrame);
    }

    // 4. Central Glazed Security Guardhouse / Control Cabin
    const cabin = createBoxMesh(
      GATE_X - 3.0,
      GATE_X + 3.0,
      0,
      3.8,
      GATE_Z - 2.6,
      GATE_Z + 2.6,
      COLOR_CABIN_SLATE,
      0.4,
      0.2
    );
    const cabinRoofTrim = createBoxMesh(
      GATE_X - 3.3,
      GATE_X + 3.3,
      3.8,
      4.4,
      GATE_Z - 2.9,
      GATE_Z + 2.9,
      COLOR_TOWER_CHARCOAL,
      0.4,
      0.25
    );
    const cabinWindow = createBoxMesh(
      GATE_X - 3.08,
      GATE_X + 3.08,
      1.1,
      3.4,
      GATE_Z - 2.68,
      GATE_Z + 2.68,
      COLOR_GLASS,
      0.25,
      0.15,
      isNight ? COLOR_NIGHT_WINDOW : 0x0d4a5a,
      isNight ? 0.85 : 0.22
    );
    windows.push({ mesh: cabinWindow, nightColor: COLOR_NIGHT_WINDOW, dayColor: COLOR_GLASS });
    group.add(cabin, cabinRoofTrim, cabinWindow);

    // 5. Foreground SRM Monument Sign & Red/Green Ornamental Planter
    const signZ = GATE_Z + 9.2;
    const planterBase = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 4.0, 0.28, 24),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.88 })
    );
    planterBase.scale.set(1.4, 1, 0.72);
    planterBase.position.set(GATE_X, 0.14, signZ);

    const redHedge = new THREE.Mesh(
      new THREE.CylinderGeometry(2.8, 3.0, 0.36, 20),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.85 })
    );
    redHedge.scale.set(1.35, 1, 0.68);
    redHedge.position.set(GATE_X, 0.26, signZ);

    const monumentPlinth = new THREE.Mesh(
      new THREE.BoxGeometry(5.4, 1.45, 0.85),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.2 })
    );
    monumentPlinth.position.set(GATE_X, 0.9, signZ);

    const monumentCrest = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 1.3),
      new THREE.MeshStandardMaterial({
        map: createSrmEmblemTexture(false),
        transparent: true,
        roughness: 0.35,
      })
    );
    monumentCrest.position.set(GATE_X - 1.5, 1.0, signZ + 0.45);
    group.add(planterBase, redHedge, monumentPlinth, monumentCrest);

    if (isNight) {
      const gateGlow = new THREE.PointLight(0xfffbeb, 2.4, 42);
      gateGlow.position.set(GATE_X, 5.6, GATE_Z);
      group.add(gateGlow);
    }

    group.userData = { name: 'Main Entrance (Gate 1)', floors: 2 };

    return {
      group,
      windows,
      labelPos: new THREE.Vector3(GATE_X, 24.5, GATE_Z),
      name: 'Main Entrance (Gate 1)',
      category: 'Entrance',
      color: '#a61b35',
      floors: 2,
    };
  }
}
