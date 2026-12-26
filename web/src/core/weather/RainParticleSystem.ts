import * as THREE from 'three';

const RAIN_COUNT = 1200;
const AREA_X = 480;
const AREA_Z = 480;
const MAX_Y = 95;

export interface RainSystemResult {
  points: THREE.Points;
  update: (deltaSec: number, rainIntensity: number, windStrength: number, windDirRad: number) => void;
  dispose: () => void;
}

/**
 * Lightweight reusable THREE.Points rain particle system.
 * Hidden completely when rainIntensity < 0.05 so dry weather pays zero draw cost.
 */
export class RainParticleSystem {
  static create(): RainSystemResult {
    const positions = new Float32Array(RAIN_COUNT * 3);
    for (let i = 0; i < RAIN_COUNT; i++) {
      positions[i * 3] = (Math.random() - 0.5) * AREA_X;
      positions[i * 3 + 1] = Math.random() * MAX_Y;
      positions[i * 3 + 2] = (Math.random() - 0.5) * AREA_Z;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
      color: 0xcbd5e1,
      size: 0.75,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });

    const points = new THREE.Points(geometry, material);
    points.name = 'CampusRainParticles';
    points.visible = false;
    points.frustumCulled = false;

    const update = (deltaSec: number, rainIntensity: number, windStrength: number, windDirRad: number) => {
      if (rainIntensity < 0.05) {
        points.visible = false;
        return;
      }
      points.visible = true;
      material.opacity = Math.min(0.75, 0.25 + rainIntensity * 0.5);

      const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const fallSpeed = 38 + rainIntensity * 28;
      const windSpeed = windStrength * 14;
      const wx = Math.sin(windDirRad) * windSpeed * deltaSec;
      const wz = Math.cos(windDirRad) * windSpeed * deltaSec;
      const dy = fallSpeed * deltaSec;

      for (let i = 0; i < RAIN_COUNT; i++) {
        const idx = i * 3;
        arr[idx] += wx;
        arr[idx + 1] -= dy;
        arr[idx + 2] += wz;

        if (arr[idx + 1] < 0) {
          arr[idx + 1] = MAX_Y;
        }
        if (arr[idx] > AREA_X / 2) arr[idx] -= AREA_X;
        else if (arr[idx] < -AREA_X / 2) arr[idx] += AREA_X;
        if (arr[idx + 2] > AREA_Z / 2) arr[idx + 2] -= AREA_Z;
        else if (arr[idx + 2] < -AREA_Z / 2) arr[idx + 2] += AREA_Z;
      }
      posAttr.needsUpdate = true;
    };

    const dispose = () => {
      geometry.dispose();
      material.dispose();
    };

    return { points, update, dispose };
  }
}
