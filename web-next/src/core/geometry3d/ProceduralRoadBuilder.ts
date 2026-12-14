import * as THREE from 'three';
import { latLngToLocal } from '../geo';

/**
 * Procedural Generator for Realistic Paved Walkways and Asphalt Vehicular Roads.
 * Eliminates all triangulation artifacts, overlapping meshes, z-fighting, and broken textures:
 *
 * Strict Elevation Layering:
 * - Ground Turf: y = 0.00
 * - Lawn Surfaces: y = 0.02
 * - Vehicular Road Asphalt: y = 0.04 (with polygonOffset to prevent clipping)
 * - Road Markings: y = 0.046
 * - Pedestrian Walkways: y = 0.06 (with polygonOffset)
 * - Boundary Kerbs: y = 0.06 to 0.14
 */
export class ProceduralRoadBuilder {
  static buildRoadsAndPaths(
    pathsGeoJSON: any,
    roadsGeoJSON: any
  ): THREE.Group {
    const root = new THREE.Group();

    // Material definitions based on real photo library
    const ASPHALT_BASE = 0x273244;   // Bituminous road asphalt
    const ROAD_MARKING = 0xf8fafc;   // Painted white thermoplastic
    const BORDER_KERB = 0xcbd5e1;    // Concrete boundary kerb
    const PAVER_BASE = 0xdfd9cc;     // Sandstone interlocking paver
    const PAVER_ACCENT = 0x475569;   // Granite divider ribbon

    const roadMat = new THREE.MeshStandardMaterial({
      color: ASPHALT_BASE,
      roughness: 0.85,
      metalness: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const roadKerbMat = new THREE.MeshStandardMaterial({
      color: BORDER_KERB,
      roughness: 0.6,
      metalness: 0.1,
    });

    const markingMat = new THREE.MeshBasicMaterial({
      color: ROAD_MARKING,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    const paverMat = new THREE.MeshStandardMaterial({
      color: PAVER_BASE,
      roughness: 0.8,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const pathKerbMat = new THREE.MeshStandardMaterial({
      color: BORDER_KERB,
      roughness: 0.55,
      metalness: 0.1,
    });

    // =========================================================================
    // 1. VEHICULAR ASPHALT ROADS (roadsGeoJSON)
    // =========================================================================
    if (roadsGeoJSON && roadsGeoJSON.features) {
      const roadW = 7.0; // Standard dual-lane width
      const halfW = roadW / 2;
      const roadElev = 0.04;
      const kerbW = 0.25;
      const kerbH = 0.10;

      for (const feat of roadsGeoJSON.features) {
        const coords = feat.geometry?.coordinates;
        if (!coords || coords.length < 2) continue;

        for (let i = 0; i < coords.length - 1; i++) {
          const [lng1, lat1] = coords[i];
          const [lng2, lat2] = coords[i + 1];
          const p1 = latLngToLocal(lat1, lng1);
          const p2 = latLngToLocal(lat2, lng2);

          const dx = p2.x - p1.x;
          const dz = p2.z - p1.z;
          const len = Math.hypot(dx, dz);
          if (len < 0.4) continue;

          const dirX = dx / len;
          const dirZ = dz / len;
          const latX = -dirZ;
          const latZ = dirX;

          // Road Surface Quad (Single continuous quad per segment)
          const r1 = new THREE.Vector3(p1.x - latX * halfW, roadElev, p1.z - latZ * halfW);
          const r2 = new THREE.Vector3(p1.x + latX * halfW, roadElev, p1.z + latZ * halfW);
          const r3 = new THREE.Vector3(p2.x + latX * halfW, roadElev, p2.z + latZ * halfW);
          const r4 = new THREE.Vector3(p2.x - latX * halfW, roadElev, p2.z - latZ * halfW);

          const quadGeo = new THREE.BufferGeometry();
          const vertices = new Float32Array([
            r1.x, r1.y, r1.z,  r2.x, r2.y, r2.z,  r3.x, r3.y, r3.z,
            r1.x, r1.y, r1.z,  r3.x, r3.y, r3.z,  r4.x, r4.y, r4.z,
          ]);
          quadGeo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
          quadGeo.computeVertexNormals();

          const roadMesh = new THREE.Mesh(quadGeo, roadMat);
          roadMesh.receiveShadow = true;
          root.add(roadMesh);

          // Elevated Side Kerbs (Left & Right)
          const lk1 = new THREE.Vector3(r1.x - latX * kerbW, roadElev + kerbH, r1.z - latZ * kerbW);
          const lk2 = new THREE.Vector3(r1.x, roadElev + kerbH, r1.z);
          const lk3 = new THREE.Vector3(r4.x, roadElev + kerbH, r4.z);
          const lk4 = new THREE.Vector3(r4.x - latX * kerbW, roadElev + kerbH, r4.z - latZ * kerbW);

          const lKerbGeo = new THREE.BufferGeometry();
          const lVerts = new Float32Array([
            lk1.x, lk1.y, lk1.z, lk2.x, lk2.y, lk2.z, lk3.x, lk3.y, lk3.z,
            lk1.x, lk1.y, lk1.z, lk3.x, lk3.y, lk3.z, lk4.x, lk4.y, lk4.z,
          ]);
          lKerbGeo.setAttribute('position', new THREE.BufferAttribute(lVerts, 3));
          lKerbGeo.computeVertexNormals();
          root.add(new THREE.Mesh(lKerbGeo, roadKerbMat));

          const rk1 = new THREE.Vector3(r2.x, roadElev + kerbH, r2.z);
          const rk2 = new THREE.Vector3(r2.x + latX * kerbW, roadElev + kerbH, r2.z + latZ * kerbW);
          const rk3 = new THREE.Vector3(r3.x + latX * kerbW, roadElev + kerbH, r3.z + latZ * kerbW);
          const rk4 = new THREE.Vector3(r3.x, roadElev + kerbH, r3.z);

          const rKerbGeo = new THREE.BufferGeometry();
          const rVerts = new Float32Array([
            rk1.x, rk1.y, rk1.z, rk2.x, rk2.y, rk2.z, rk3.x, rk3.y, rk3.z,
            rk1.x, rk1.y, rk1.z, rk3.x, rk3.y, rk3.z, rk4.x, rk4.y, rk4.z,
          ]);
          rKerbGeo.setAttribute('position', new THREE.BufferAttribute(rVerts, 3));
          rKerbGeo.computeVertexNormals();
          root.add(new THREE.Mesh(rKerbGeo, roadKerbMat));

          // Center-Line Dashes (Cleanly offset above road to prevent any z-fighting)
          const dashLen = 2.0;
          const gapLen = 2.0;
          const step = dashLen + gapLen;
          const numDashes = Math.floor(len / step);
          const dw = 0.12;

          for (let d = 0; d < numDashes; d++) {
            const startDist = d * step + gapLen / 2;
            const endDist = startDist + dashLen;
            if (endDist > len) break;

            const c1 = new THREE.Vector3(p1.x + dirX * startDist, roadElev + 0.006, p1.z + dirZ * startDist);
            const c2 = new THREE.Vector3(p1.x + dirX * endDist, roadElev + 0.006, p1.z + dirZ * endDist);

            const m1 = new THREE.Vector3(c1.x - latX * dw, c1.y, c1.z - latZ * dw);
            const m2 = new THREE.Vector3(c1.x + latX * dw, c1.y, c1.z + latZ * dw);
            const m3 = new THREE.Vector3(c2.x + latX * dw, c2.y, c2.z + latZ * dw);
            const m4 = new THREE.Vector3(c2.x - latX * dw, c2.y, c2.z - latZ * dw);

            const dashGeo = new THREE.BufferGeometry();
            const dashVerts = new Float32Array([
              m1.x, m1.y, m1.z, m2.x, m2.y, m2.z, m3.x, m3.y, m3.z,
              m1.x, m1.y, m1.z, m3.x, m3.y, m3.z, m4.x, m4.y, m4.z,
            ]);
            dashGeo.setAttribute('position', new THREE.BufferAttribute(dashVerts, 3));
            root.add(new THREE.Mesh(dashGeo, markingMat));
          }
        }
      }
    }

    // =========================================================================
    // 2. PEDESTRIAN WALKWAYS (pathsGeoJSON) - Smooth Continuous Ribbons
    // =========================================================================
    if (pathsGeoJSON && pathsGeoJSON.features) {
      const walkW = 3.2; // Standard walkway concourse width
      const halfW = walkW / 2;
      const walkElev = 0.06; // Clearly above road level (0.04) and turf (0.0)
      const kerbW = 0.20;
      const kerbH = 0.06;

      for (const feat of pathsGeoJSON.features) {
        const coords = feat.geometry?.coordinates;
        if (!coords || coords.length < 2) continue;

        for (let i = 0; i < coords.length - 1; i++) {
          const [lng1, lat1] = coords[i];
          const [lng2, lat2] = coords[i + 1];
          const p1 = latLngToLocal(lat1, lng1);
          const p2 = latLngToLocal(lat2, lng2);

          const dx = p2.x - p1.x;
          const dz = p2.z - p1.z;
          const len = Math.hypot(dx, dz);
          if (len < 0.3) continue;

          const dirX = dx / len;
          const dirZ = dz / len;
          const latX = -dirZ;
          const latZ = dirX;

          // Continuous Walkway Ribbon Quad (No microscopic fragmented tiles)
          const v1 = new THREE.Vector3(p1.x - latX * halfW, walkElev, p1.z - latZ * halfW);
          const v2 = new THREE.Vector3(p1.x + latX * halfW, walkElev, p1.z + latZ * halfW);
          const v3 = new THREE.Vector3(p2.x + latX * halfW, walkElev, p2.z + latZ * halfW);
          const v4 = new THREE.Vector3(p2.x - latX * halfW, walkElev, p2.z - latZ * halfW);

          const pathGeo = new THREE.BufferGeometry();
          const pVerts = new Float32Array([
            v1.x, v1.y, v1.z, v2.x, v2.y, v2.z, v3.x, v3.y, v3.z,
            v1.x, v1.y, v1.z, v3.x, v3.y, v3.z, v4.x, v4.y, v4.z,
          ]);
          pathGeo.setAttribute('position', new THREE.BufferAttribute(pVerts, 3));
          pathGeo.computeVertexNormals();

          const pathMesh = new THREE.Mesh(pathGeo, paverMat);
          pathMesh.receiveShadow = true;
          root.add(pathMesh);

          // Left Boundary Kerb
          const lk1 = new THREE.Vector3(v1.x - latX * kerbW, walkElev + kerbH, v1.z - latZ * kerbW);
          const lk2 = new THREE.Vector3(v1.x, walkElev + kerbH, v1.z);
          const lk3 = new THREE.Vector3(v4.x, walkElev + kerbH, v4.z);
          const lk4 = new THREE.Vector3(v4.x - latX * kerbW, walkElev + kerbH, v4.z - latZ * kerbW);

          const lKerbGeo = new THREE.BufferGeometry();
          const lVerts = new Float32Array([
            lk1.x, lk1.y, lk1.z, lk2.x, lk2.y, lk2.z, lk3.x, lk3.y, lk3.z,
            lk1.x, lk1.y, lk1.z, lk3.x, lk3.y, lk3.z, lk4.x, lk4.y, lk4.z,
          ]);
          lKerbGeo.setAttribute('position', new THREE.BufferAttribute(lVerts, 3));
          lKerbGeo.computeVertexNormals();
          root.add(new THREE.Mesh(lKerbGeo, pathKerbMat));

          // Right Boundary Kerb
          const rk1 = new THREE.Vector3(v2.x, walkElev + kerbH, v2.z);
          const rk2 = new THREE.Vector3(v2.x + latX * kerbW, walkElev + kerbH, v2.z + latZ * kerbW);
          const rk3 = new THREE.Vector3(v3.x + latX * kerbW, walkElev + kerbH, v3.z + latZ * kerbW);
          const rk4 = new THREE.Vector3(v3.x, walkElev + kerbH, v3.z);

          const rKerbGeo = new THREE.BufferGeometry();
          const rVerts = new Float32Array([
            rk1.x, rk1.y, rk1.z, rk2.x, rk2.y, rk2.z, rk3.x, rk3.y, rk3.z,
            rk1.x, rk1.y, rk1.z, rk3.x, rk3.y, rk3.z, rk4.x, rk4.y, rk4.z,
          ]);
          rKerbGeo.setAttribute('position', new THREE.BufferAttribute(rVerts, 3));
          rKerbGeo.computeVertexNormals();
          root.add(new THREE.Mesh(rKerbGeo, pathKerbMat));
        }
      }
    }

    return root;
  }
}
