import React, { useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import * as THREE from 'three';
import { latLngToLocal } from '../../core/geo';
import { ArchitecturalBuildingBuilder } from '../../core/geometry3d/ArchitecturalBuildingBuilder';
import { ProceduralRoadBuilder } from '../../core/geometry3d/ProceduralRoadBuilder';
import { FlagAndParkingGenerator } from '../../core/geometry3d/FlagAndParkingGenerator';
import { Gate1EntranceGenerator } from '../../core/geometry3d/Gate1EntranceGenerator';
import { CampusLandmarksGenerator } from '../../core/geometry3d/CampusLandmarksGenerator';
import { ProceduralTextureFactory } from '../../core/geometry3d/ProceduralTextureFactory';
import { CampusVegetationSystem } from '../../core/geometry3d/CampusVegetationSystem';
import { CampusPropsSystem } from '../../core/geometry3d/CampusPropsSystem';
import { CampusWeatherService } from '../../core/weather/CampusWeatherService';
import { getOverrideWeatherState, mapWeatherToVisualState } from '../../core/weather/WeatherMapper';
import { WeatherOverrideMode, WeatherVisualState } from '../../core/weather/WeatherTypes';
import { RainParticleSystem } from '../../core/weather/RainParticleSystem';
import { SportsAndFoodCourtGenerator } from '../../core/geometry3d/SportsAndFoodCourtGenerator';
import { SolarInfo, RouteResult, CampusLabel } from '../../types/campus';
import { UserLocation } from '../../core/geolocation';
export type { CampusLabel };

import { getBuildingFloors, getBuildingPalette, BUILDING_FLOOR_COUNTS } from '../../core/geometry3d/BuildingSpecs';
export { getBuildingFloors, getBuildingPalette, BUILDING_FLOOR_COUNTS };

export interface CampusMap3DHandle {
  setWalkControl: (dir: 'front' | 'back' | 'left' | 'right', active: boolean) => void;
  focusUserLocation: () => void;
}

interface CampusMap3DProps {
  buildingsGeoJSON: any;
  pathsGeoJSON: any;
  roadsGeoJSON: any;
  groundsGeoJSON: any;
  sportsGeoJSON: any;
  solarInfo: SolarInfo;
  activeRoute: RouteResult | null;
  activeFilter: string;
  isWalkMode: boolean;
  walkPov: '1st' | '3rd';
  isAngleLocked: boolean;
  is2DLocked?: boolean;
  selectedBuildingName?: string | null;
  currentUserLocation?: UserLocation | null;
  onSelectBuilding: (name: string, feature: any) => void;
  onLabelsUpdate?: (labels: CampusLabel[]) => void;
}

function createNaturalGrassTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  // Natural vibrant green base (#38a169)
  ctx.fillStyle = '#38a169';
  ctx.fillRect(0, 0, size, size);

  // Subtle mowing stripes (alternating soft luminance bands)
  const stripeW = 64;
  for (let x = 0; x < size; x += stripeW * 2) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(x, 0, stripeW, size);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.04)';
    ctx.fillRect(x + stripeW, 0, stripeW, size);
  }

  // Organic grass blade / turf texture flecks
  for (let i = 0; i < 6000; i++) {
    const gx = Math.random() * size;
    const gy = Math.random() * size;
    const colorType = Math.random();
    if (colorType < 0.35) {
      ctx.fillStyle = '#48bb78';
    } else if (colorType < 0.7) {
      ctx.fillStyle = '#2f855a';
    } else {
      ctx.fillStyle = '#68d391';
    }
    const h = 2 + Math.random() * 3;
    ctx.fillRect(gx, gy, 1.5, h);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(90, 90);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

let cachedCampusGrassTexture: THREE.CanvasTexture | null = null;
function getCampusGrassTexture(): THREE.CanvasTexture {
  if (!cachedCampusGrassTexture) {
    cachedCampusGrassTexture = createNaturalGrassTexture();
  }
  return cachedCampusGrassTexture;
}

export const CampusMap3D = forwardRef<CampusMap3DHandle, CampusMap3DProps>(
  (
    {
      buildingsGeoJSON,
      pathsGeoJSON,
      roadsGeoJSON,
      groundsGeoJSON,
      sportsGeoJSON,
      solarInfo,
      activeRoute,
      activeFilter,
      isWalkMode,
      walkPov,
      isAngleLocked,
      is2DLocked = false,
      selectedBuildingName = null,
      currentUserLocation = null,
      onSelectBuilding,
      onLabelsUpdate,
    },
    ref
  ) => {
  const mountRef = useRef<HTMLDivElement>(null);

  // References to dynamic lights and scene elements
  const sceneRef = useRef<THREE.Scene | null>(null);
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);
  const ambientLightRef = useRef<THREE.AmbientLight | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const starsRef = useRef<THREE.Points | null>(null);
  const buildingMeshesRef = useRef<THREE.Mesh[]>([]);
  const windowPanelsRef = useRef<{ mesh: THREE.Mesh; nightColor: number; dayColor: number }[]>([]);
  const streetLampsGroupRef = useRef<THREE.Group | null>(null);
  const groundMeshRef = useRef<THREE.Mesh | null>(null);
  const sportsGroupRef = useRef<THREE.Group | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const raycasterRef = useRef(new THREE.Raycaster());
  const mousePosRef = useRef(new THREE.Vector2());

  // Label anchors in 3D world space
  const labelAnchorsRef = useRef<{ id: string; name: string; category: string; color: string; pos: THREE.Vector3; feature: any }[]>([]);
  const buildingRootGroupRef = useRef<THREE.Group | null>(null);
  const flagParkingGroupRef = useRef<THREE.Group | null>(null);
  const gate1GroupRef = useRef<THREE.Group | null>(null);
  const landmarksGroupRef = useRef<THREE.Group | null>(null);
  const vegetationGroupRef = useRef<THREE.Group | null>(null);
  const vegetationDisposerRef = useRef<(() => void) | null>(null);
  const vegetationWindRef = useRef<((t: number) => void) | null>(null);
  const propsGroupRef = useRef<THREE.Group | null>(null);
  const propsDisposerRef = useRef<(() => void) | null>(null);
  const weatherServiceRef = useRef<CampusWeatherService | null>(null);
  const weatherVisualRef = useRef<WeatherVisualState>(
    mapWeatherToVisualState(new CampusWeatherService().getState())
  );
  const weatherOverrideRef = useRef<WeatherOverrideMode>('live');
  const landmarksUpdaterRef = useRef<((t: number) => void) | null>(null);
  const roadsGroupRef = useRef<THREE.Group | null>(null);

  // Orbit camera control state (Aerial Overview)
  const isDraggingRef = useRef(false);
  const previousMousePositionRef = useRef({ x: 0, y: 0 });
  const aerialAngleRef = useRef({ theta: Math.PI / 3.8, phi: Math.PI / 3.4, radius: 260 });
  const panOffsetRef = useRef({ x: 0, z: 0 });

  // Track live mouse position over viewport for cursor-aware features (zoom, walk mode entry)
  const lastCursorWorldPosRef = useRef<THREE.Vector3 | null>(null);

  // Walk Mode camera states (1st-person street-level only, constrained to roads/paths)
  const walkPosRef = useRef(new THREE.Vector3(25.0, 1.8, 80.0));
  const walkHeadingRef = useRef(-Math.PI / 2);
  const walkPitchRef = useRef(0.0);

  // Smoothly pan camera to focus on the selected block
  useEffect(() => {
    if (!selectedBuildingName) return;
    const norm = (s: string) => s.replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
    const target = norm(selectedBuildingName);
    if (!target) return;
    const match = labelAnchorsRef.current.find((a) => {
      const aNorm = norm(a.name);
      return aNorm === target || aNorm.includes(target) || target.includes(aNorm);
    });
    if (match) {
      panOffsetRef.current.x = match.pos.x;
      panOffsetRef.current.z = match.pos.z;
    }
  }, [selectedBuildingName]);

  // Keep live refs for isWalkMode, walkPov, and isAngleLocked to avoid stale closures & scene teardown
  const isWalkModeRef = useRef(isWalkMode);
  isWalkModeRef.current = isWalkMode;
  const walkPovRef = useRef(walkPov);
  walkPovRef.current = walkPov;
  const isAngleLockedRef = useRef(isAngleLocked);
  isAngleLockedRef.current = isAngleLocked || is2DLocked;

  useEffect(() => {
    if (is2DLocked) {
      aerialAngleRef.current.phi = 0.02;
      aerialAngleRef.current.theta = 0;
      aerialAngleRef.current.radius = 460;
      panOffsetRef.current.x = 20;
      panOffsetRef.current.z = 120;
    } else {
      aerialAngleRef.current.phi = 0.92;
      aerialAngleRef.current.radius = 240;
    }
  }, [is2DLocked]);

  // Virtual D-pad button controls state (Front/Back/Left/Right)
  const virtualWalkControlsRef = useRef<{ front: boolean; back: boolean; left: boolean; right: boolean }>({
    front: false,
    back: false,
    left: false,
    right: false,
  });

  useImperativeHandle(ref, () => ({
    setWalkControl: (dir, active) => {
      virtualWalkControlsRef.current[dir] = active;
    },
    focusUserLocation: () => {
      if (!currentUserLocation) return;
      const loc = latLngToLocal(currentUserLocation.lat, currentUserLocation.lng);
      panOffsetRef.current.x = loc.x;
      panOffsetRef.current.z = loc.z;
      aerialAngleRef.current.radius = Math.min(aerialAngleRef.current.radius, 120);
    },
  }));

  // Cache road and pathway line segments for exact street-level snapping
  const roadSegmentsRef = useRef<{ a: THREE.Vector3; b: THREE.Vector3 }[]>([]);

  // Collect road and pathway segments whenever roadsGeoJSON or pathsGeoJSON update
  useEffect(() => {
    const segs: { a: THREE.Vector3; b: THREE.Vector3 }[] = [];
    const collectSegments = (geo: any) => {
      if (!geo || !geo.features) return;
      for (const feat of geo.features) {
        const coords = feat.geometry?.coordinates;
        if (!coords) continue;
        const addLine = (line: any[]) => {
          for (let i = 0; i < line.length - 1; i++) {
            const [lng1, lat1] = line[i];
            const [lng2, lat2] = line[i + 1];
            const p1 = latLngToLocal(lat1, lng1);
            const p2 = latLngToLocal(lat2, lng2);
            segs.push({
              a: new THREE.Vector3(p1.x, 0, p1.z),
              b: new THREE.Vector3(p2.x, 0, p2.z),
            });
          }
        };
        if (feat.geometry.type === 'LineString') {
          addLine(coords);
        } else if (feat.geometry.type === 'MultiLineString') {
          for (const line of coords) {
            addLine(line);
          }
        }
      }
    };
    collectSegments(roadsGeoJSON);
    collectSegments(pathsGeoJSON);
    roadSegmentsRef.current = segs;
  }, [roadsGeoJSON, pathsGeoJSON]);

  const flagUpdaterRef = useRef<((timeSeconds: number) => void) | null>(null);

  // Helper: find closest point on line segment AB to point P in XZ plane
  const closestPointOnSegmentXZ = (px: number, pz: number, a: THREE.Vector3, b: THREE.Vector3) => {
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const lenSq = abx * abx + abz * abz;
    if (lenSq < 0.0001) return { x: a.x, z: a.z, dist: Math.hypot(px - a.x, pz - a.z) };
    const t = Math.max(0, Math.min(1, ((px - a.x) * abx + (pz - a.z) * abz) / lenSq));
    const cx = a.x + t * abx;
    const cz = a.z + t * abz;
    return { x: cx, z: cz, dist: Math.hypot(px - cx, pz - cz) };
  };

  // When Walk Mode toggles ON: snap position directly to nearest road/walkway near cursor or view focus
  useEffect(() => {
    if (isWalkMode) {
      let refX = panOffsetRef.current.x;
      let refZ = panOffsetRef.current.z;

      // Use cursor location if it was hovering within campus view (< 160m from view center)
      if (lastCursorWorldPosRef.current) {
        const dFromCenter = Math.hypot(
          lastCursorWorldPosRef.current.x - panOffsetRef.current.x,
          lastCursorWorldPosRef.current.z - panOffsetRef.current.z
        );
        if (dFromCenter < 160) {
          refX = lastCursorWorldPosRef.current.x;
          refZ = lastCursorWorldPosRef.current.z;
        }
      }

      let targetX = refX;
      let targetZ = refZ;
      let roadHeading = Math.atan2(-targetZ, -targetX);

      // Always snap to the closest point on ANY road or pedestrian path segment
      const segs = roadSegmentsRef.current;
      if (segs && segs.length > 0) {
        let bestDist = Infinity;
        let bestPt = { x: targetX, z: targetZ };
        let bestSeg = segs[0];

        for (const seg of segs) {
          const res = closestPointOnSegmentXZ(refX, refZ, seg.a, seg.b);
          if (res.dist < bestDist) {
            bestDist = res.dist;
            bestPt = { x: res.x, z: res.z };
            bestSeg = seg;
          }
        }

        targetX = bestPt.x;
        targetZ = bestPt.z;

        // Orient camera straight down the road segment towards central campus
        const dx = bestSeg.b.x - bestSeg.a.x;
        const dz = bestSeg.b.z - bestSeg.a.z;
        const h1 = Math.atan2(dz, dx);
        const h2 = Math.atan2(-dz, -dx);
        const toCenterAngle = Math.atan2(-targetZ, -targetX);
        const diff1 = Math.abs(Math.atan2(Math.sin(h1 - toCenterAngle), Math.cos(h1 - toCenterAngle)));
        const diff2 = Math.abs(Math.atan2(Math.sin(h2 - toCenterAngle), Math.cos(h2 - toCenterAngle)));
        roadHeading = diff1 <= diff2 ? h1 : h2;
      }

      // Position pedestrian avatar right at street level on the road
      walkPosRef.current.set(targetX, 0, targetZ);
      walkPitchRef.current = 0.0;
      walkHeadingRef.current = roadHeading;

      // Immediately synchronize camera on the road without flying through void
      if (walkPovRef.current === '1st') {
        currentCamPosRef.current.set(targetX, 1.8, targetZ);
        currentCamLookRef.current.set(
          targetX + Math.cos(roadHeading) * 20,
          1.8,
          targetZ + Math.sin(roadHeading) * 20
        );
      } else {
        const chaseDist = 7.5;
        const chaseH = 3.8;
        currentCamPosRef.current.set(
          targetX - Math.cos(roadHeading) * chaseDist,
          chaseH,
          targetZ - Math.sin(roadHeading) * chaseDist
        );
        currentCamLookRef.current.set(
          targetX + Math.cos(roadHeading) * 8,
          1.8,
          targetZ + Math.sin(roadHeading) * 8
        );
      }
    }
  }, [isWalkMode]);

  // Track currently pressed keys for smooth real-time walking
  const keysPressedRef = useRef<{ [key: string]: boolean }>({});

  // Current animated camera position and target
  const currentCamPosRef = useRef(new THREE.Vector3(150, 180, 250));
  const currentCamLookRef = useRef(new THREE.Vector3(0, 15, 0));

  useEffect(() => {
    if (!mountRef.current) return;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const width = mountRef.current.clientWidth;
    const height = mountRef.current.clientHeight;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 3500);
    cameraRef.current = camera;

    // Game-style conservative device profile: smooth 60fps without GPU thermal throttling
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
      depth: true,
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    mountRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Lights
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x142012, 0.65);
    hemiLight.position.set(0, 500, 0);
    scene.add(hemiLight);
    hemiLightRef.current = hemiLight;

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.35);
    scene.add(ambientLight);
    ambientLightRef.current = ambientLight;

    const sunLight = new THREE.DirectionalLight(0xffffff, 1.5);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 1400;
    const d = 600;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.radius = 2.0;
    scene.add(sunLight);
    sunLightRef.current = sunLight;

    // Stage 6: Visibility-responsive atmospheric fog (kept near-invisible when clear)
    scene.fog = new THREE.FogExp2(0xdbeafe, 0.00015);

    // Stage 6 CP5: Lightweight rain particle system (hidden in dry weather)
    const rainSystem = RainParticleSystem.create();
    scene.add(rainSystem.points);

    // Start live Open-Meteo weather polling (12-min interval, safe fallback)
    const weatherSvc = new CampusWeatherService();
    weatherServiceRef.current = weatherSvc;
    const unsubWeather = weatherSvc.subscribe((liveState) => {
      if (weatherOverrideRef.current === 'live') {
        weatherVisualRef.current = mapWeatherToVisualState(liveState);
      }
    });
    weatherSvc.start();

    // Developer console override hook: window.__setWeatherOverride('clear'|'overcast'|'fog'|'night'|'rain'|'live')
    (window as any).__setWeatherOverride = (mode: WeatherOverrideMode) => {
      weatherOverrideRef.current = mode;
      const override = getOverrideWeatherState(mode);
      weatherVisualRef.current = mapWeatherToVisualState(override ?? weatherSvc.getState());
      const wvNow = weatherVisualRef.current;
      if (sunLightRef.current) {
        const baseSun = mode === 'night' ? 1.2 : 1.6;
        sunLightRef.current.intensity = baseSun * (0.38 + wvNow.directSunIntensity * 0.72);
        sunLightRef.current.shadow.radius = 1.6 + wvNow.cloudiness * 3.4;
      }
      if (hemiLightRef.current) {
        hemiLightRef.current.intensity = (mode === 'night' ? 0.55 : 0.95) * (0.7 + wvNow.diffuseLightIntensity * 0.55);
      }
      if (ambientLightRef.current) {
        ambientLightRef.current.intensity = (mode === 'night' ? 0.35 : 0.45) * (0.75 + wvNow.diffuseLightIntensity * 0.5);
      }
      // Stage 6 CP4: Sync existing building window emissive panels on weather/night override
      const emissiveMult = mode === 'night' ? 1.0 : wvNow.nightLightMultiplier;
      for (const wp of windowPanelsRef.current) {
        const mat = wp.mesh.material as THREE.MeshStandardMaterial;
        if (!mat || !mat.emissive) continue;
        mat.emissive.setHex(emissiveMult > 0.4 ? wp.nightColor : wp.dayColor);
        mat.emissiveIntensity = emissiveMult > 0.4 ? 0.85 * emissiveMult : 0.08 * emissiveMult;
      }
      return weatherVisualRef.current;
    };

    // Natural Green Campus Turf Ground (2.2km x 2.2km) — Stage 2 Procedural PBR
    const groundGeo = new THREE.PlaneGeometry(2200, 2200);
    const turfPBR = ProceduralTextureFactory.acquireTurf(false, 48);
    const groundMat = new THREE.MeshStandardMaterial({
      map: turfPBR.map,
      roughnessMap: turfPBR.roughnessMap,
      bumpMap: turfPBR.bumpMap,
      bumpScale: 0.25,
      color: 0xffffff,
      roughness: 0.94,
      metalness: 0.0,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0.0;
    ground.receiveShadow = true;
    scene.add(ground);
    groundMeshRef.current = ground;

    // Groups for Street Lamps and Sports
    const streetLampsGroup = new THREE.Group();
    scene.add(streetLampsGroup);
    streetLampsGroupRef.current = streetLampsGroup;

    const sportsGroup = new THREE.Group();
    scene.add(sportsGroup);
    sportsGroupRef.current = sportsGroup;

    // Stars Field
    const starCount = 1200;
    const starGeo = new THREE.BufferGeometry();
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount * 3; i += 3) {
      starPositions[i] = (Math.random() - 0.5) * 2200;
      starPositions[i + 1] = Math.random() * 700 + 100;
      starPositions[i + 2] = (Math.random() - 0.5) * 2200;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, transparent: true, opacity: 0.8 });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);
    starsRef.current = stars;

    // Attach existing geometry groups if already built
    if (buildingRootGroupRef.current) scene.add(buildingRootGroupRef.current);
    if (flagParkingGroupRef.current) scene.add(flagParkingGroupRef.current);
    if (gate1GroupRef.current) scene.add(gate1GroupRef.current);
    if (landmarksGroupRef.current) scene.add(landmarksGroupRef.current);
    if (vegetationGroupRef.current) scene.add(vegetationGroupRef.current);
    if (propsGroupRef.current) scene.add(propsGroupRef.current);
    if (roadsGroupRef.current) scene.add(roadsGroupRef.current);

    // Mouse handlers for Orbit, Pan & 3D Click
    const dom = renderer.domElement;
    let isRightClick = false;
    let isCtrlPanActive = false;
    let clickStartX = 0;
    let clickStartY = 0;

    const onMouseDown = (e: MouseEvent) => {
      isDraggingRef.current = true;
      isRightClick = e.button === 2 || e.ctrlKey;
      clickStartX = e.clientX;
      clickStartY = e.clientY;
      previousMousePositionRef.current = { x: e.clientX, y: e.clientY };
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const hoverGroundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hoverMouseVec = new THREE.Vector2();
    const hoverHitVec = new THREE.Vector3();

    const onMouseMove = (e: MouseEvent) => {
      // Only update hover raycast when pointer is directly over the 3D canvas (not over UI buttons)
      if (!isDraggingRef.current && e.target === dom && cameraRef.current && mountRef.current) {
        const rect = mountRef.current.getBoundingClientRect();
        hoverMouseVec.set(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          -((e.clientY - rect.top) / rect.height) * 2 + 1
        );
        raycasterRef.current.setFromCamera(hoverMouseVec, cameraRef.current);
        if (raycasterRef.current.ray.intersectPlane(hoverGroundPlane, hoverHitVec)) {
          if (!lastCursorWorldPosRef.current) {
            lastCursorWorldPosRef.current = new THREE.Vector3();
          }
          lastCursorWorldPosRef.current.copy(hoverHitVec);
        }
      }

      // Ctrl + Cursor Move: pan the 3D map pane smoothly with cursor movement (no click needed)
      if (e.ctrlKey && !isDraggingRef.current && !isWalkModeRef.current && e.target === dom) {
        if (!isCtrlPanActive) {
          isCtrlPanActive = true;
          previousMousePositionRef.current = { x: e.clientX, y: e.clientY };
          return;
        }
        const deltaX = e.clientX - previousMousePositionRef.current.x;
        const deltaY = e.clientY - previousMousePositionRef.current.y;
        previousMousePositionRef.current = { x: e.clientX, y: e.clientY };

        const factor = Math.max(0.28, aerialAngleRef.current.radius * 0.0018);
        const forward = new THREE.Vector3(-Math.sin(aerialAngleRef.current.theta), 0, -Math.cos(aerialAngleRef.current.theta));
        const right = new THREE.Vector3(Math.cos(aerialAngleRef.current.theta), 0, -Math.sin(aerialAngleRef.current.theta));
        panOffsetRef.current.x += (-right.x * deltaX + forward.x * deltaY) * factor;
        panOffsetRef.current.z += (-right.z * deltaX + forward.z * deltaY) * factor;
        return;
      }
      if (!e.ctrlKey) {
        isCtrlPanActive = false;
      }

      if (!isDraggingRef.current) return;
      const deltaX = e.clientX - previousMousePositionRef.current.x;
      const deltaY = e.clientY - previousMousePositionRef.current.y;

      if (isWalkModeRef.current) {
        // First/Third Person Look Controls
        walkHeadingRef.current -= deltaX * 0.005;
        walkPitchRef.current = Math.max(-0.6, Math.min(0.6, walkPitchRef.current - deltaY * 0.005));
      } else if (isRightClick) {
        // Pan
        const factor = 0.45;
        const forward = new THREE.Vector3(-Math.sin(aerialAngleRef.current.theta), 0, -Math.cos(aerialAngleRef.current.theta));
        const right = new THREE.Vector3(Math.cos(aerialAngleRef.current.theta), 0, -Math.sin(aerialAngleRef.current.theta));
        panOffsetRef.current.x += (-right.x * deltaX + forward.x * deltaY) * factor;
        panOffsetRef.current.z += (-right.z * deltaX + forward.z * deltaY) * factor;
      } else if (!isAngleLockedRef.current) {
        // Aerial Orbit Rotation
        aerialAngleRef.current.theta -= deltaX * 0.006;
        aerialAngleRef.current.phi = Math.max(0.15, Math.min(Math.PI / 2.05, aerialAngleRef.current.phi + deltaY * 0.006));
      }

      previousMousePositionRef.current = { x: e.clientX, y: e.clientY };
    };

    const onMouseUp = (e: MouseEvent) => {
      isDraggingRef.current = false;
      // Detect tap/click without drag for 3D building selection
      const dragDist = Math.hypot(e.clientX - clickStartX, e.clientY - clickStartY);
      if (dragDist < 5 && cameraRef.current && mountRef.current) {
        const rect = mountRef.current.getBoundingClientRect();
        mousePosRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        mousePosRef.current.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

        raycasterRef.current.setFromCamera(mousePosRef.current, cameraRef.current);
        const intersects = raycasterRef.current.intersectObjects(buildingMeshesRef.current);

        if (intersects.length > 0) {
          let curr: THREE.Object3D | null = intersects[0].object;
          while (curr && !curr.userData?.name) {
            curr = curr.parent;
          }
          if (curr?.userData?.name) {
            onSelectBuilding(curr.userData.name, curr.userData.feature);
          }
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (!isWalkModeRef.current && cameraRef.current && mountRef.current) {
        const oldRadius = aerialAngleRef.current.radius;
        // Determine zoom scale factor
        const zoomFactor = e.deltaY > 0 ? 1.12 : 0.88;
        const newRadius = Math.max(35, Math.min(1000, oldRadius * zoomFactor));
        
        if (newRadius === oldRadius) return;

        // Raycast from cursor position to find the 3D point the cursor is hovering over
        const rect = mountRef.current.getBoundingClientRect();
        const mouseX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const mouseY = -((e.clientY - rect.top) / rect.height) * 2 + 1;

        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(new THREE.Vector2(mouseX, mouseY), cameraRef.current);

        // Find intersection with buildings first, or fall back to ground plane (y = 0 or y = 18 target height)
        let hitPoint: THREE.Vector3 | null = null;
        if (buildingMeshesRef.current && buildingMeshesRef.current.length > 0) {
          const intersects = raycaster.intersectObjects(buildingMeshesRef.current, false);
          if (intersects.length > 0) {
            hitPoint = intersects[0].point;
          }
        }

        if (!hitPoint) {
          // Intersect with ground plane at y = 0
          const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
          const target = new THREE.Vector3();
          if (raycaster.ray.intersectPlane(groundPlane, target)) {
            hitPoint = target;
          }
        }

        if (hitPoint) {
          // Current camera look target center on horizontal plane
          const cx = panOffsetRef.current.x;
          const cz = panOffsetRef.current.z;

          // Shift pan offset towards the cursor hit point proportionally to the zoom delta
          // When zooming in (newRadius < oldRadius), shift center towards cursor point
          // When zooming out (newRadius > oldRadius), pull center back slightly
          const deltaRatio = 1 - (newRadius / oldRadius);
          // Apply damping (0.65) to keep zoom-to-point smooth and controllable
          panOffsetRef.current.x += (hitPoint.x - cx) * deltaRatio * 0.65;
          panOffsetRef.current.z += (hitPoint.z - cz) * deltaRatio * 0.65;
        }

        aerialAngleRef.current.radius = newRadius;
      }
    };

    dom.addEventListener('mousedown', onMouseDown);
    dom.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    dom.addEventListener('wheel', onWheel);

    // Touch controls for Mobile (1-finger orbit/tap, 2-finger pinch-zoom & pan)
    let touchMode: 'none' | 'orbit' | 'pinch' = 'none';
    let touchStartX = 0;
    let touchStartY = 0;
    let prevTouchX = 0;
    let prevTouchY = 0;
    let prevPinchDist = 0;
    let prevPinchMidX = 0;
    let prevPinchMidY = 0;
    let touchStartTime = 0;

    const getPinchInfo = (t1: Touch, t2: Touch) => ({
      dist: Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY),
      midX: (t1.clientX + t2.clientX) / 2,
      midY: (t1.clientY + t2.clientY) / 2,
    });

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        touchMode = 'orbit';
        const t = e.touches[0];
        touchStartX = t.clientX;
        touchStartY = t.clientY;
        prevTouchX = t.clientX;
        prevTouchY = t.clientY;
        touchStartTime = performance.now();
      } else if (e.touches.length === 2) {
        touchMode = 'pinch';
        const info = getPinchInfo(e.touches[0], e.touches[1]);
        prevPinchDist = info.dist;
        prevPinchMidX = info.midX;
        prevPinchMidY = info.midY;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (touchMode === 'none') return;
      e.preventDefault();
      if (touchMode === 'orbit' && e.touches.length === 1) {
        const t = e.touches[0];
        const dx = t.clientX - prevTouchX;
        const dy = t.clientY - prevTouchY;
        prevTouchX = t.clientX;
        prevTouchY = t.clientY;

        if (isWalkModeRef.current) {
          walkHeadingRef.current -= dx * 0.006;
          walkPitchRef.current = Math.max(-0.5, Math.min(0.6, walkPitchRef.current - dy * 0.005));
        } else {
          aerialAngleRef.current.theta -= dx * 0.007;
          if (!isAngleLockedRef.current) {
            aerialAngleRef.current.phi = Math.max(
              0.2,
              Math.min(Math.PI / 2 - 0.05, aerialAngleRef.current.phi - dy * 0.007)
            );
          }
        }
      } else if (touchMode === 'pinch' && e.touches.length === 2 && !isWalkModeRef.current) {
        const info = getPinchInfo(e.touches[0], e.touches[1]);
        // Pinch zoom
        if (prevPinchDist > 10) {
          const scale = prevPinchDist / Math.max(10, info.dist);
          aerialAngleRef.current.radius = Math.max(
            25,
            Math.min(750, aerialAngleRef.current.radius * scale)
          );
        }
        // 2-finger pan
        const dx = info.midX - prevPinchMidX;
        const dy = info.midY - prevPinchMidY;
        const panSpeed = aerialAngleRef.current.radius * 0.0022;
        const theta = aerialAngleRef.current.theta;
        const forwardX = -Math.sin(theta);
        const forwardZ = -Math.cos(theta);
        const rightX = Math.cos(theta);
        const rightZ = -Math.sin(theta);
        panOffsetRef.current.x -= (rightX * dx + forwardX * dy) * panSpeed;
        panOffsetRef.current.z -= (rightZ * dx + forwardZ * dy) * panSpeed;

        prevPinchDist = info.dist;
        prevPinchMidX = info.midX;
        prevPinchMidY = info.midY;
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (touchMode === 'orbit' && e.touches.length === 0) {
        const dt = performance.now() - touchStartTime;
        const dist = Math.hypot(prevTouchX - touchStartX, prevTouchY - touchStartY);
        if (dt < 280 && dist < 10 && mountRef.current && cameraRef.current) {
          const rect = mountRef.current.getBoundingClientRect();
          mousePosRef.current.x = ((prevTouchX - rect.left) / rect.width) * 2 - 1;
          mousePosRef.current.y = -((prevTouchY - rect.top) / rect.height) * 2 + 1;
          raycasterRef.current.setFromCamera(mousePosRef.current, cameraRef.current);
          const hits = raycasterRef.current.intersectObjects(buildingMeshesRef.current);
          if (hits.length > 0) {
            const { name, feature } = hits[0].object.userData;
            if (name) onSelectBuilding(name, feature);
          }
        }
      }
      if (e.touches.length === 0) {
        touchMode = 'none';
      } else if (e.touches.length === 1) {
        touchMode = 'orbit';
        prevTouchX = e.touches[0].clientX;
        prevTouchY = e.touches[0].clientY;
      }
    };

    dom.addEventListener('touchstart', onTouchStart, { passive: false });
    dom.addEventListener('touchmove', onTouchMove, { passive: false });
    dom.addEventListener('touchend', onTouchEnd);

    // Keyboard controls in Walk mode (W/S or Up/Down to move strictly along paths)
    const onKeyDown = (e: KeyboardEvent) => {
      keysPressedRef.current[e.key.toLowerCase()] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // Animation & Smooth Camera Interpolation Loop with Page Visibility pause
    let animId: number;
    let isTabVisible = !document.hidden;
    let lastLabelUpdateTime = 0;

    const onVisibilityChange = () => {
      isTabVisible = !document.hidden;
      if (isTabVisible) {
        cancelAnimationFrame(animId);
        animate();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const animate = () => {
      if (!isTabVisible) return;
      animId = requestAnimationFrame(animate);
      if (!mountRef.current || mountRef.current.clientWidth === 0 || mountRef.current.clientHeight === 0) {
        return;
      }

      // Animate realistic Indian National Flag cloth & wind sway + swimming ducks
      const tSec = performance.now() * 0.001;
      flagUpdaterRef.current?.(tSec);
      landmarksUpdaterRef.current?.(tSec);

      // Path-constrained walking movement (keyboard Arrows/WASD + on-screen Front/Back/Left/Right)
      if (isWalkModeRef.current) {
        const moveSpeed = 0.75;
        const heading = walkHeadingRef.current;
        const forward = new THREE.Vector3(Math.cos(heading), 0, Math.sin(heading));

        const keys = keysPressedRef.current;
        const vCtrl = virtualWalkControlsRef.current;
        let moved = false;
        if (keys['w'] || keys['arrowup'] || vCtrl.front) {
          walkPosRef.current.addScaledVector(forward, moveSpeed);
          moved = true;
        }
        if (keys['s'] || keys['arrowdown'] || vCtrl.back) {
          walkPosRef.current.addScaledVector(forward, -moveSpeed);
          moved = true;
        }
        if (keys['a'] || keys['arrowleft'] || vCtrl.left) {
          walkHeadingRef.current -= 0.035;
        }
        if (keys['d'] || keys['arrowright'] || vCtrl.right) {
          walkHeadingRef.current += 0.035;
        }

        // Constrain walk position strictly onto the nearest road/path segment
        if (moved && roadSegmentsRef.current.length > 0) {
          let bestDist = Infinity;
          let bestPt = { x: walkPosRef.current.x, z: walkPosRef.current.z };
          for (const seg of roadSegmentsRef.current) {
            const res = closestPointOnSegmentXZ(walkPosRef.current.x, walkPosRef.current.z, seg.a, seg.b);
            if (res.dist < bestDist) {
              bestDist = res.dist;
              bestPt = { x: res.x, z: res.z };
            }
          }
          walkPosRef.current.x = bestPt.x;
          walkPosRef.current.z = bestPt.z;
        }
      }

      // Compute Target Camera Position & LookAt
      const targetCamPos = new THREE.Vector3();
      const targetCamLook = new THREE.Vector3();

      if (isWalkModeRef.current) {
        const wp = walkPosRef.current;
        const wh = walkHeadingRef.current;
        const pitch = walkPitchRef.current;

        if (walkPovRef.current === '1st') {
          // 1st Person POV: Eye level at 1.8m looking forward along path
          targetCamPos.set(wp.x, 1.8, wp.z);
          targetCamLook.set(
            wp.x + Math.cos(wh) * 30,
            1.8 + Math.sin(pitch) * 30,
            wp.z + Math.sin(wh) * 30
          );
        } else {
          // 3rd Person POV (no person/avatar mesh): Elevated chase view behind & above path point
          const chaseDist = 7.5;
          const chaseHeight = 3.8;
          targetCamPos.set(
            wp.x - Math.cos(wh) * chaseDist,
            chaseHeight,
            wp.z - Math.sin(wh) * chaseDist
          );
          targetCamLook.set(
            wp.x + Math.cos(wh) * 8,
            1.8 + Math.sin(pitch) * 12,
            wp.z + Math.sin(wh) * 8
          );
        }
      } else {
        // Aerial Orbit Mode
        const { theta, phi, radius } = aerialAngleRef.current;
        const cx = panOffsetRef.current.x;
        const cz = panOffsetRef.current.z;

        targetCamPos.x = cx + radius * Math.sin(phi) * Math.sin(theta);
        targetCamPos.y = radius * Math.cos(phi);
        targetCamPos.z = cz + radius * Math.sin(phi) * Math.cos(theta);

        targetCamLook.set(cx, 18, cz);
      }

      // Smooth Lerp Transition between camera states (higher response factor in walk mode)
      const lerpSpeed = isWalkModeRef.current ? 0.2 : 0.08;
      currentCamPosRef.current.lerp(targetCamPos, lerpSpeed);
      currentCamLookRef.current.lerp(targetCamLook, lerpSpeed);

      if (cameraRef.current) {
        cameraRef.current.position.copy(currentCamPosRef.current);
        cameraRef.current.lookAt(currentCamLookRef.current);
      }

      // Stage 6 Checkpoints 2 & 3: smooth fog & shadow softness only (no light-intensity fighting with solarInfo)
      const wv = weatherVisualRef.current;
      const wLerp = 0.05;
      if (scene.fog && (scene.fog as THREE.FogExp2).isFogExp2) {
        const fog = scene.fog as THREE.FogExp2;
        if (Math.abs(wv.fogDensity - fog.density) > 0.00001) {
          fog.density += (wv.fogDensity - fog.density) * wLerp;
        }
        const targetFogHex = wv.condition === 'fog' ? 0xcbd5e1 : wv.rainIntensity > 0.2 ? 0x94a3b8 : 0xdbeafe;
        fog.color.r += (((targetFogHex >> 16) & 255) / 255 - fog.color.r) * wLerp;
        fog.color.g += (((targetFogHex >> 8) & 255) / 255 - fog.color.g) * wLerp;
        fog.color.b += ((targetFogHex & 255) / 255 - fog.color.b) * wLerp;
      }
      rainSystem.update(0.016, wv.rainIntensity, wv.windStrength, wv.windDirectionRad);

      renderer.render(scene, camera);

      // Throttle 3D -> 2D screen label projections (~10fps) to prevent React re-render storms
      const now = performance.now();
      if (
        onLabelsUpdate &&
        mountRef.current &&
        !isWalkModeRef.current &&
        now - lastLabelUpdateTime > 100
      ) {
        lastLabelUpdateTime = now;
        const w = mountRef.current.clientWidth;
        const h = mountRef.current.clientHeight;
        const halfW = w / 2;
        const halfH = h / 2;

        const projectedLabels: CampusLabel[] = [];
        for (const item of labelAnchorsRef.current) {
          const clonePos = item.pos.clone();
          clonePos.project(camera);

          const isVisible = clonePos.z < 1 && clonePos.x >= -1.1 && clonePos.x <= 1.1 && clonePos.y >= -1.1 && clonePos.y <= 1.1;

          projectedLabels.push({
            id: item.id,
            name: item.name.replace(/\s*\([^)]*\)/g, '').trim(),
            category: item.category,
            color: item.color,
            x: item.pos.x,
            z: item.pos.z,
            screenX: clonePos.x * halfW + halfW,
            screenY: -(clonePos.y * halfH) + halfH,
            visible: isVisible,
          });
        }
        onLabelsUpdate(projectedLabels);
      }
    };
    animate();

    const handleResize = () => {
      if (!mountRef.current) return;
      const w = mountRef.current.clientWidth;
      const h = mountRef.current.clientHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);
    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(mountRef.current);

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver?.disconnect();
      dom.removeEventListener('mousedown', onMouseDown);
      dom.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('touchstart', onTouchStart);
      dom.removeEventListener('touchmove', onTouchMove);
      dom.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      unsubWeather();
      weatherSvc.stop();
      rainSystem.dispose();
      scene.remove(rainSystem.points);
      delete (window as any).__setWeatherOverride;
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      renderer.dispose();
      if (mountRef.current) {
        mountRef.current.innerHTML = '';
      }
    };
  }, []);

  // Day & Night Solar lighting updates
  useEffect(() => {
    if (!sceneRef.current || !sunLightRef.current || !ambientLightRef.current || !hemiLightRef.current) return;

    const { sunAltitude, sunAzimuth, isNight, isGoldenHour } = solarInfo;
    const dist = 700;
    const sunY = Math.sin(sunAltitude) * dist;
    const sunHorizontalDist = Math.cos(sunAltitude) * dist;
    const sunX = Math.sin(sunAzimuth) * sunHorizontalDist;
    const sunZ = -Math.cos(sunAzimuth) * sunHorizontalDist;

    sunLightRef.current.position.set(sunX, Math.max(sunY, -100), sunZ);

    if (isNight || weatherOverrideRef.current === 'night') {
      sceneRef.current.background = new THREE.Color(0x0a101d);
      sceneRef.current.fog = new THREE.FogExp2(0x0a101d, 0.0003);

      // Disable directional hard casting shadows and clear shadow map at night
      sunLightRef.current.castShadow = false;
      if (sunLightRef.current.shadow.map) {
        sunLightRef.current.shadow.map.dispose();
        sunLightRef.current.shadow.map = null as any;
      }
      if (groundMeshRef.current) {
        groundMeshRef.current.receiveShadow = false;
        if (groundMeshRef.current.material instanceof THREE.MeshStandardMaterial) {
          groundMeshRef.current.material.color.setHex(0x52796f);
        }
      }

      // Soft cool moonlight placed high overhead in celestial space
      sunLightRef.current.position.set(150, 480, -150);
      sunLightRef.current.color.setHex(0xa5b4fc);
      sunLightRef.current.intensity = 1.6;

      // Generous ambient sky radiance so facades and ground stay clearly visible
      ambientLightRef.current.color.setHex(0x475569);
      ambientLightRef.current.intensity = 1.35;

      // Hemisphere light for clear vertical contrast between upper sky and ground
      hemiLightRef.current.color.setHex(0x60a5fa);
      hemiLightRef.current.groundColor.setHex(0x1e293b);
      hemiLightRef.current.intensity = 1.0;

      if (starsRef.current) starsRef.current.visible = true;

      // Illuminated windows at night (supporting both Standard and Basic materials)
      windowPanelsRef.current.forEach(({ mesh, nightColor }) => {
        if (mesh.material instanceof THREE.MeshStandardMaterial) {
          mesh.material.emissive.setHex(nightColor);
          mesh.material.emissiveIntensity = 1.0;
        } else if (mesh.material instanceof THREE.MeshBasicMaterial) {
          mesh.material.color.setHex(nightColor);
          mesh.material.opacity = 0.95;
        }
      });
      if (streetLampsGroupRef.current) streetLampsGroupRef.current.visible = true;
    } else if (isGoldenHour) {
      sceneRef.current.background = new THREE.Color(0xfba262);
      sceneRef.current.fog = new THREE.FogExp2(0xfba262, 0.0012);

      sunLightRef.current.color.setHex(0xf97316);
      sunLightRef.current.intensity = 1.6;

      ambientLightRef.current.color.setHex(0xfef3c7);
      ambientLightRef.current.intensity = 0.6;

      hemiLightRef.current.color.setHex(0xfde047);
      hemiLightRef.current.groundColor.setHex(0x27272a);

      if (starsRef.current) starsRef.current.visible = false;
      if (streetLampsGroupRef.current) streetLampsGroupRef.current.visible = true;
    } else {
      sceneRef.current.background = new THREE.Color(0x7dd3fc);
      sceneRef.current.fog = new THREE.FogExp2(0xe0f2fe, 0.00025);

      sunLightRef.current.castShadow = true;
      if (groundMeshRef.current) {
        groundMeshRef.current.receiveShadow = true;
        if (groundMeshRef.current.material instanceof THREE.MeshStandardMaterial) {
          groundMeshRef.current.material.color.setHex(0xffffff);
        }
      }
      sunLightRef.current.color.setHex(0xfffaee);
      sunLightRef.current.intensity = 1.6;

      ambientLightRef.current.color.setHex(0xe0f2fe);
      ambientLightRef.current.intensity = 1.1;

      hemiLightRef.current.color.setHex(0x7dd3fc);
      hemiLightRef.current.groundColor.setHex(0x22543d);
      hemiLightRef.current.intensity = 0.85;

      if (starsRef.current) starsRef.current.visible = false;

      windowPanelsRef.current.forEach(({ mesh, dayColor }) => {
        if (mesh.material instanceof THREE.MeshStandardMaterial) {
          mesh.material.emissive.setHex(0x000000);
          mesh.material.emissiveIntensity = 0.0;
        } else if (mesh.material instanceof THREE.MeshBasicMaterial) {
          mesh.material.color.setHex(dayColor);
          mesh.material.opacity = 0.65;
        }
      });
      if (streetLampsGroupRef.current) streetLampsGroupRef.current.visible = false;
    }
  }, [solarInfo]);

  // Procedurally Build Realistic 3D Buildings using Architectural Generators
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || !buildingsGeoJSON || !buildingsGeoJSON.features) return;

    // Remove previously rendered groups from scene
    if (buildingRootGroupRef.current && scene) {
      scene.remove(buildingRootGroupRef.current);
    }
    if (flagParkingGroupRef.current && scene) {
      scene.remove(flagParkingGroupRef.current);
    }
    if (gate1GroupRef.current && scene) {
      scene.remove(gate1GroupRef.current);
    }
    buildingMeshesRef.current = [];
    windowPanelsRef.current = [];
    labelAnchorsRef.current = [];

    // Master Architectural Dispatcher
    const { buildingMeshes, windows, labels, rootGroup } = ArchitecturalBuildingBuilder.buildCampus(
      buildingsGeoJSON,
      solarInfo.isNight
    );

    buildingRootGroupRef.current = rootGroup;
    rootGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    scene.add(rootGroup);
    buildingMeshesRef.current = buildingMeshes;
    windowPanelsRef.current = windows;
    labelAnchorsRef.current = labels;

    // Flag Park (animated India Flag + Plaza), Central Lawn & SRM-AP Parking Lot
    const { group: flagParkingGroup, updateFlag } = FlagAndParkingGenerator.generate(solarInfo.isNight);
    flagParkingGroupRef.current = flagParkingGroup;
    scene.add(flagParkingGroup);
    flagUpdaterRef.current = updateFlag;

    // Gate 1 (New SRM University-AP Main Entrance)
    const gate1Result = Gate1EntranceGenerator.generate(solarInfo.isNight);
    gate1GroupRef.current = gate1Result.group;
    scene.add(gate1Result.group);

    // Sports Complex (Tennis, Cricket, Volleyball, Practice Nets, Football + Floodlights) & Food Court
    scene.add(SportsAndFoodCourtGenerator.generate(solarInfo.isNight));
    windowPanelsRef.current.push(...gate1Result.windows);

    // Basketball Court, Roadside Median, Vedavathi Fountain & Ducks, Mess Lawn
    if (landmarksGroupRef.current && scene) scene.remove(landmarksGroupRef.current);
    const { group: landmarksGroup, updateLandmarks } = CampusLandmarksGenerator.generate(
      solarInfo.isNight,
      buildingsGeoJSON
    );
    landmarksGroupRef.current = landmarksGroup;
    landmarksUpdaterRef.current = updateLandmarks;
    scene.add(landmarksGroup);

    // Stage 3: Instanced Procedural Campus Vegetation (with polygon & road/path width exclusion + wind shader)
    if (vegetationGroupRef.current && scene) scene.remove(vegetationGroupRef.current);
    if (vegetationDisposerRef.current) vegetationDisposerRef.current();
    const veg = CampusVegetationSystem.generate(solarInfo.isNight, {
      buildingsGeoJSON,
      roadsGeoJSON,
      pathsGeoJSON,
      sportsGeoJSON,
    });
    vegetationGroupRef.current = veg.group;
    vegetationDisposerRef.current = veg.dispose;
    vegetationWindRef.current = veg.updateWind;
    scene.add(veg.group);

    // Stage 5: Instanced Campus Props (benches, streetlights, dustbins, signboards, bike stands)
    if (propsGroupRef.current && scene) scene.remove(propsGroupRef.current);
    if (propsDisposerRef.current) propsDisposerRef.current();
    const propsRes = CampusPropsSystem.generate(solarInfo.isNight, {
      buildingsGeoJSON,
      roadsGeoJSON,
      pathsGeoJSON,
      sportsGeoJSON,
    });
    propsGroupRef.current = propsRes.group;
    propsDisposerRef.current = propsRes.dispose;
    scene.add(propsRes.group);

    return () => {
      flagUpdaterRef.current = null;
      landmarksUpdaterRef.current = null;
      if (buildingRootGroupRef.current && scene) scene.remove(buildingRootGroupRef.current);
      if (flagParkingGroupRef.current && scene) scene.remove(flagParkingGroupRef.current);
      if (gate1GroupRef.current && scene) scene.remove(gate1GroupRef.current);
      if (landmarksGroupRef.current && scene) scene.remove(landmarksGroupRef.current);
      if (vegetationGroupRef.current && scene) scene.remove(vegetationGroupRef.current);
      if (vegetationDisposerRef.current) {
        vegetationDisposerRef.current();
        vegetationDisposerRef.current = null;
      }
      vegetationWindRef.current = null;
      if (propsGroupRef.current && scene) scene.remove(propsGroupRef.current);
      if (propsDisposerRef.current) {
        propsDisposerRef.current();
        propsDisposerRef.current = null;
      }
    };
  }, [buildingsGeoJSON]);

  // Roads, Pedestrian Walkways & Street Lamp Orbs
  useEffect(() => {
    const scene = sceneRef.current;
    const lampsGroup = streetLampsGroupRef.current;
    if (!scene || !lampsGroup) return;

    while (lampsGroup.children.length > 0) {
      lampsGroup.remove(lampsGroup.children[0]);
    }

    if (pathsGeoJSON && pathsGeoJSON.features) {
      const lampSphereGeo = new THREE.SphereGeometry(1.5, 8, 8);
      const lampGlowMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.95,
      });

      let count = 0;
      for (const feat of pathsGeoJSON.features) {
        const coords = feat.geometry?.coordinates;
        if (!coords) continue;

        for (let i = 0; i < coords.length; i += 3) {
          const [lng, lat] = coords[i];
          const local = latLngToLocal(lat, lng);
          const lampMesh = new THREE.Mesh(lampSphereGeo, lampGlowMat);
          lampMesh.position.set(local.x, 3.4, local.z);
          lampsGroup.add(lampMesh);
          count++;
          if (count > 250) break;
        }
        if (count > 250) break;
      }
    }

    // Realistic Procedural Paved Walkways and Asphalt Roads
    if ((pathsGeoJSON && pathsGeoJSON.features) || (roadsGeoJSON && roadsGeoJSON.features)) {
      if (roadsGroupRef.current && scene) scene.remove(roadsGroupRef.current);
      const roadsGroup = ProceduralRoadBuilder.buildRoadsAndPaths(pathsGeoJSON, roadsGeoJSON);
      roadsGroupRef.current = roadsGroup;
      scene.add(roadsGroup);
    }

    return () => {
      if (roadsGroupRef.current && scene) scene.remove(roadsGroupRef.current);
    };
  }, [pathsGeoJSON, roadsGeoJSON]);

  // Sports Complex in 3D (Athletics Track, Cricket, Soccer, Courts)
  useEffect(() => {
    const group = sportsGroupRef.current;
    if (!group || !sportsGeoJSON || !sportsGeoJSON.features) return;

    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }

    for (const feat of sportsGeoJSON.features) {
      const coords = feat.geometry?.coordinates;
      if (!coords || !coords[0]) continue;
      const ring = coords[0];

      const shape = new THREE.Shape();
      for (let i = 0; i < ring.length; i++) {
        const [lng, lat] = ring[i];
        const local = latLngToLocal(lat, lng);
        if (i === 0) shape.moveTo(local.x, local.z);
        else shape.lineTo(local.x, local.z);
      }

      const geo = new THREE.ShapeGeometry(shape);
      // Correct mathematical rotation: +PI/2 preserves +Z south and -Z north coordinates
      geo.rotateX(Math.PI / 2);

      const sport = feat.properties?.sport;
      let color = 0x0284c7; // Default court blue
      let yElev = 0.2;

      if (sport === 'running') {
        color = 0x991b1b; // Tartan red running track
        yElev = 0.22;
      } else if (sport === 'soccer') {
        color = 0x15803d; // Lush green soccer turf infield
        yElev = 0.24;
      } else if (sport === 'cricket') {
        color = 0xb45309; // Terracotta clay cricket outfield
        yElev = 0.2;
      } else if (sport === 'volleyball') {
        color = 0xea580c; // Vibrant orange court
        yElev = 0.22;
      } else if (sport === 'tennis' || sport === 'basketball') {
        color = 0x0284c7; // Synthetic blue court
        yElev = 0.22;
      }

      const mat = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.85,
        metalness: 0.1,
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = yElev;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }, [sportsGeoJSON]);

  // Active navigation route ribbon (3D glowing TubeGeometry + chevrons + destination beacon) + Live User GPS Arrow
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    let routeGroup: THREE.Group | null = null;
    if (activeRoute && activeRoute.coordinates.length > 1) {
      routeGroup = new THREE.Group();
      const points: THREE.Vector3[] = [];
      if (currentUserLocation) {
        const uLoc = latLngToLocal(currentUserLocation.lat, currentUserLocation.lng);
        points.push(new THREE.Vector3(uLoc.x, 1.35, uLoc.z));
      }
      for (const [lat, lng] of activeRoute.coordinates) {
        const local = latLngToLocal(lat, lng);
        points.push(new THREE.Vector3(local.x, 1.35, local.z));
      }

      // Deduplicate consecutive identical points so CatmullRomCurve3 never produces NaN tangents
      const cleanPoints: THREE.Vector3[] = [];
      for (const pt of points) {
        if (cleanPoints.length === 0 || cleanPoints[cleanPoints.length - 1].distanceTo(pt) > 0.2) {
          cleanPoints.push(pt);
        }
      }

      if (cleanPoints.length >= 2) {
        const curve = new THREE.CatmullRomCurve3(cleanPoints, false, 'catmullrom', 0.15);

        // Spaced 3D blue directional chevron cones along the route (no straight line)
        const totalLen = curve.getLength();
        const stepDist = 14;
        const chevronGeo = new THREE.ConeGeometry(0.95, 2.2, 4);
        chevronGeo.rotateX(Math.PI / 2);
        const chevronMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
        for (let d = 8; d < totalLen - 6; d += stepDist) {
          const u = d / totalLen;
          const pos = curve.getPointAt(u);
          const tangent = curve.getTangentAt(u);
          const chevron = new THREE.Mesh(chevronGeo, chevronMat);
          chevron.position.set(pos.x, pos.y + 0.95, pos.z);
          chevron.lookAt(pos.x + tangent.x, pos.y + 0.95, pos.z + tangent.z);
          routeGroup.add(chevron);
        }

        // Destination Beacon Pin
        const destPt = cleanPoints[cleanPoints.length - 1];
        const pinMat = new THREE.MeshStandardMaterial({
          color: 0xe11d48,
          emissive: 0xf43f5e,
          emissiveIntensity: 0.7,
        });
        const pinHead = new THREE.Mesh(new THREE.SphereGeometry(1.8, 16, 16), pinMat);
        pinHead.position.set(destPt.x, 7.5, destPt.z);
        const pinStem = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 6.5, 8), pinMat);
        pinStem.position.set(destPt.x, 4.2, destPt.z);
        routeGroup.add(pinHead, pinStem);
      }
      scene.add(routeGroup);
    }

    let userGroup: THREE.Group | null = null;
    if (currentUserLocation) {
      const uLoc = latLngToLocal(currentUserLocation.lat, currentUserLocation.lng);
      userGroup = new THREE.Group();
      userGroup.position.set(uLoc.x, 0.35, uLoc.z);

      // Glowing accuracy halo ring
      const ringGeo = new THREE.RingGeometry(1.8, 3.2, 24);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      });
      userGroup.add(new THREE.Mesh(ringGeo, ringMat));

      // Raised 3D directional arrow cone
      const coneGeo = new THREE.ConeGeometry(1.4, 3.6, 4);
      coneGeo.rotateX(Math.PI / 2);
      const coneMat = new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.85,
        roughness: 0.25,
      });
      const arrowMesh = new THREE.Mesh(coneGeo, coneMat);
      arrowMesh.position.y = 1.4;

      // Orient arrow by GPS heading or toward next route point
      let yaw = 0;
      if (typeof currentUserLocation.heading === 'number' && !Number.isNaN(currentUserLocation.heading)) {
        yaw = (-currentUserLocation.heading * Math.PI) / 180;
      } else if (activeRoute && activeRoute.coordinates.length >= 1) {
        const nextLoc = latLngToLocal(activeRoute.coordinates[0][0], activeRoute.coordinates[0][1]);
        yaw = Math.atan2(nextLoc.x - uLoc.x, nextLoc.z - uLoc.z);
      }
      arrowMesh.rotation.y = yaw;
      userGroup.add(arrowMesh);
      scene.add(userGroup);
    }

    return () => {
      if (routeGroup && scene) scene.remove(routeGroup);
      if (userGroup && scene) scene.remove(userGroup);
    };
  }, [activeRoute, currentUserLocation]);

    return (
      <div className="w-full h-full relative overflow-hidden select-none">
        <div ref={mountRef} className="w-full h-full touch-none cursor-grab active:cursor-grabbing" />
      </div>
    );
  }
);
