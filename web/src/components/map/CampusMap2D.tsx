import React, { useEffect, useRef, useImperativeHandle, forwardRef } from 'react';
import { latLngToLocal, localToLatLng } from '../../core/geo';
import {
  CAMPUS_CATEGORY_COLORS,
  SELECTED_DESTINATION_COLOR,
  classifyBuildingCategory,
  isMajorCampusLandmark,
} from '../../core/campusTheme';
import { SearchResultItem } from '../../core/search';
import { RouteResult } from '../../types/campus';
import { UserLocation } from '../../core/geolocation';

export interface CampusMap2DHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  recenter: () => void;
  focusUserLocation: () => void;
  toggleRotation: () => void;
  fitRoute: (route: RouteResult) => void;
}

interface CampusMap2DProps {
  buildingsGeoJSON: any;
  pathsGeoJSON: any;
  roadsGeoJSON: any;
  groundsGeoJSON: any;
  facilitiesGeoJSON: any;
  sportsGeoJSON: any;
  roomsGeoJSON: any;
  selectedFloor: number | null;
  activeRoute: RouteResult | null;
  isNight: boolean;
  selectedBuildingName?: string | null;
  showLabels?: boolean;
  verifiedDestinations?: SearchResultItem[];
  currentUserLocation?: UserLocation | null;
  onSelectBuilding: (name: string, feature: any) => void;
  onSelectRoom: (room: any) => void;
  onMapClick?: (lat: number, lng: number) => void;
  onRotationChange?: (rotRad: number) => void;
}

interface LocalPolygonFeature {
  name: string;
  category: ReturnType<typeof classifyBuildingCategory>;
  isMajor: boolean;
  rings: { x: number; z: number }[][];
  center: { x: number; z: number };
  feature: any;
}

interface LocalLineFeature {
  points: { x: number; z: number }[];
  props: any;
}

function pointInPolygon(px: number, pz: number, ring: { x: number; z: number }[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i].x, zi = ring[i].z;
    const xj = ring[j].x, zj = ring[j].z;
    const intersect = zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export const CampusMap2D = forwardRef<CampusMap2DHandle, CampusMap2DProps>(
  (
    {
      buildingsGeoJSON,
      pathsGeoJSON,
      roadsGeoJSON,
      groundsGeoJSON,
      sportsGeoJSON,
      activeRoute,
      isNight,
      selectedBuildingName,
      showLabels = true,
      verifiedDestinations = [],
      currentUserLocation = null,
      onSelectBuilding,
      onMapClick,
      onRotationChange,
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const showLabelsRef = useRef(showLabels);
    useEffect(() => {
      showLabelsRef.current = showLabels;
    }, [showLabels]);

    // Camera state (smoothly interpolated towards targetCamRef)
    const camRef = useRef({ x: 0, z: 0, scale: 1.4, rotation: -Math.PI / 2 });
    const targetCamRef = useRef({ x: 0, z: 0, scale: 1.4, rotation: -Math.PI / 2 });
    const hasAutoFittedRef = useRef(false);

    // Cached local-metric geometry
    const buildingsLocalRef = useRef<LocalPolygonFeature[]>([]);
    const groundsLocalRef = useRef<LocalPolygonFeature[]>([]);
    const sportsLocalRef = useRef<LocalPolygonFeature[]>([]);
    const roadsLocalRef = useRef<LocalLineFeature[]>([]);
    const pathsLocalRef = useRef<LocalLineFeature[]>([]);
    const campusBoundsRef = useRef({ minX: -200, maxX: 200, minZ: -300, maxZ: 300 });

    // Live props refs for 60fps Canvas render loop
    const isNightRef = useRef(isNight);
    isNightRef.current = isNight;
    const activeRouteRef = useRef(activeRoute);
    activeRouteRef.current = activeRoute;
    const selectedNameRef = useRef(selectedBuildingName);
    selectedNameRef.current = selectedBuildingName;
    const verifiedDestsRef = useRef(verifiedDestinations);
    verifiedDestsRef.current = verifiedDestinations;
    const currentUserLocationRef = useRef(currentUserLocation);
    currentUserLocationRef.current = currentUserLocation;
    const onSelectBuildingRef = useRef(onSelectBuilding);
    onSelectBuildingRef.current = onSelectBuilding;
    const onMapClickRef = useRef(onMapClick);
    onMapClickRef.current = onMapClick;
    const onRotationChangeRef = useRef(onRotationChange);
    onRotationChangeRef.current = onRotationChange;

    // Compute auto-fit camera framing (75-85% screen fill + landscape rotation)
    const computeFitCampusCamera = (preferLandscape = true) => {
      const container = containerRef.current;
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const b = campusBoundsRef.current;
      const campusW = Math.max(40, b.maxX - b.minX);
      const campusH = Math.max(40, b.maxZ - b.minZ);
      const cx = (b.minX + b.maxX) / 2;
      const cz = (b.minZ + b.maxZ) / 2;

      const rot = preferLandscape && campusH > campusW && w > h ? -Math.PI / 2 : 0;
      const rotW = Math.abs(campusW * Math.cos(rot)) + Math.abs(campusH * Math.sin(rot));
      const rotH = Math.abs(campusW * Math.sin(rot)) + Math.abs(campusH * Math.cos(rot));
      const scale = Math.max(0.45, Math.min((w * 0.8) / rotW, (h * 0.78) / rotH));

      targetCamRef.current = { x: cx, z: cz, scale, rotation: rot };
      onRotationChangeRef.current?.(rot);
    };

    const computeFitRouteCamera = (route: RouteResult) => {
      const container = containerRef.current;
      if (!container || !route.coordinates || route.coordinates.length < 2) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;

      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const [lat, lng] of route.coordinates) {
        const p = latLngToLocal(lat, lng);
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minZ = Math.min(minZ, p.z);
        maxZ = Math.max(maxZ, p.z);
      }

      const pad = 45;
      const spanW = Math.max(80, maxX - minX + pad * 2);
      const spanH = Math.max(80, maxZ - minZ + pad * 2);
      const cx = (minX + maxX) / 2;
      const cz = (minZ + maxZ) / 2;
      const rot = targetCamRef.current.rotation;

      const rotW = Math.abs(spanW * Math.cos(rot)) + Math.abs(spanH * Math.sin(rot));
      const rotH = Math.abs(spanW * Math.sin(rot)) + Math.abs(spanH * Math.cos(rot));
      const scale = Math.max(0.7, Math.min(4.5, Math.min((w * 0.72) / rotW, (h * 0.65) / rotH)));

      targetCamRef.current = { x: cx, z: cz, scale, rotation: rot };
    };

    useImperativeHandle(ref, () => ({
      zoomIn: () => {
        targetCamRef.current.scale = Math.min(7.0, targetCamRef.current.scale * 1.3);
      },
      zoomOut: () => {
        targetCamRef.current.scale = Math.max(0.4, targetCamRef.current.scale / 1.3);
      },
      recenter: () => {
        if (activeRouteRef.current) {
          computeFitRouteCamera(activeRouteRef.current);
        } else {
          computeFitCampusCamera(targetCamRef.current.rotation !== 0);
        }
      },
      focusUserLocation: () => {
        const u = currentUserLocationRef.current;
        if (!u) return;
        const loc = latLngToLocal(u.lat, u.lng);
        targetCamRef.current.x = loc.x;
        targetCamRef.current.z = loc.z;
        targetCamRef.current.scale = Math.max(targetCamRef.current.scale, 2.2);
      },
      toggleRotation: () => {
        const nextRot = Math.abs(targetCamRef.current.rotation) < 0.1 ? -Math.PI / 2 : 0;
        computeFitCampusCamera(nextRot !== 0);
      },
      fitRoute: (route: RouteResult) => {
        computeFitRouteCamera(route);
      },
    }));

    // Parse & project GeoJSON into local metric coordinates
    useEffect(() => {
      const parsePolygons = (geo: any): LocalPolygonFeature[] => {
        if (!geo?.features) return [];
        const out: LocalPolygonFeature[] = [];
        for (const feat of geo.features) {
          const geom = feat.geometry;
          if (!geom) continue;
          const name = feat.properties?.name || 'Campus Block';
          const category = classifyBuildingCategory(name, feat.properties);
          const isMajor = isMajorCampusLandmark(name);

          const rawRings =
            geom.type === 'Polygon'
              ? [geom.coordinates[0]]
              : geom.type === 'MultiPolygon'
              ? geom.coordinates.map((p: any) => p[0])
              : [];

          const rings: { x: number; z: number }[][] = [];
          let sumX = 0, sumZ = 0, count = 0;
          for (const r of rawRings) {
            if (!Array.isArray(r)) continue;
            const localRing = r.map(([lng, lat]: [number, number]) => {
              const p = latLngToLocal(lat, lng);
              sumX += p.x;
              sumZ += p.z;
              count++;
              return p;
            });
            rings.push(localRing);
          }

          if (count > 0) {
            out.push({
              name,
              category,
              isMajor,
              rings,
              center: { x: sumX / count, z: sumZ / count },
              feature: feat,
            });
          }
        }
        return out;
      };

      const parseLines = (geo: any): LocalLineFeature[] => {
        if (!geo?.features) return [];
        const out: LocalLineFeature[] = [];
        for (const feat of geo.features) {
          const geom = feat.geometry;
          if (!geom) continue;
          const lines =
            geom.type === 'LineString'
              ? [geom.coordinates]
              : geom.type === 'MultiLineString'
              ? geom.coordinates
              : [];
          for (const line of lines) {
            if (!Array.isArray(line) || line.length < 2) continue;
            out.push({
              points: line.map(([lng, lat]: [number, number]) => latLngToLocal(lat, lng)),
              props: feat.properties || {},
            });
          }
        }
        return out;
      };

      buildingsLocalRef.current = parsePolygons(buildingsGeoJSON);
      groundsLocalRef.current = parsePolygons(groundsGeoJSON);
      sportsLocalRef.current = parsePolygons(sportsGeoJSON);
      roadsLocalRef.current = parseLines(roadsGeoJSON);
      pathsLocalRef.current = parseLines(pathsGeoJSON);

      // Compute campus bounding envelope from buildings + sports
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const b of [...buildingsLocalRef.current, ...sportsLocalRef.current]) {
        for (const r of b.rings) {
          for (const p of r) {
            minX = Math.min(minX, p.x);
            maxX = Math.max(maxX, p.x);
            minZ = Math.min(minZ, p.z);
            maxZ = Math.max(maxZ, p.z);
          }
        }
      }
      if (isFinite(minX)) {
        campusBoundsRef.current = { minX, maxX, minZ, maxZ };
        if (!hasAutoFittedRef.current) {
          hasAutoFittedRef.current = true;
          computeFitCampusCamera(true);
          camRef.current = { ...targetCamRef.current };
        }
      }
    }, [buildingsGeoJSON, groundsGeoJSON, sportsGeoJSON, roadsGeoJSON, pathsGeoJSON]);

    // Auto-frame route when navigation starts
    useEffect(() => {
      if (activeRoute && activeRoute.coordinates.length >= 2) {
        computeFitRouteCamera(activeRoute);
      }
    }, [activeRoute]);

    // Canvas Render Loop + Pointer Interaction
    useEffect(() => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const worldToScreen = (wx: number, wz: number, w: number, h: number, cam: typeof camRef.current) => {
        const dx = wx - cam.x;
        const dz = wz - cam.z;
        const c = Math.cos(cam.rotation);
        const s = Math.sin(cam.rotation);
        return {
          x: w / 2 + (dx * c - dz * s) * cam.scale,
          y: h / 2 + (dx * s + dz * c) * cam.scale,
        };
      };

      const screenToWorld = (sx: number, sy: number, w: number, h: number, cam: typeof camRef.current) => {
        const rx = (sx - w / 2) / cam.scale;
        const rz = (sy - h / 2) / cam.scale;
        const c = Math.cos(-cam.rotation);
        const s = Math.sin(-cam.rotation);
        return {
          x: cam.x + (rx * c - rz * s),
          z: cam.z + (rx * s + rz * c),
        };
      };

      const drawPolygonPath = (ring: { x: number; z: number }[], w: number, h: number, cam: typeof camRef.current) => {
        for (let i = 0; i < ring.length; i++) {
          const pt = worldToScreen(ring[i].x, ring[i].z, w, h, cam);
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.closePath();
      };

      let animId = 0;
      const render = () => {
        animId = requestAnimationFrame(render);

        const w = container.clientWidth;
        const h = container.clientHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
          canvas.width = Math.floor(w * dpr);
          canvas.height = Math.floor(h * dpr);
        }

        // Smooth camera interpolation
        const cam = camRef.current;
        const tgt = targetCamRef.current;
        cam.x += (tgt.x - cam.x) * 0.16;
        cam.z += (tgt.z - cam.z) * 0.16;
        cam.scale += (tgt.scale - cam.scale) * 0.16;
        cam.rotation += (tgt.rotation - cam.rotation) * 0.16;

        ctx.save();
        ctx.scale(dpr, dpr);

        const night = isNightRef.current;

        // 1. Stylized Campus Turf Background (clean, no external tile noise)
        ctx.fillStyle = night ? '#08121f' : '#eef5ec';
        ctx.fillRect(0, 0, w, h);

        // Subtle game-map grid dots
        ctx.fillStyle = night ? 'rgba(148, 163, 184, 0.06)' : 'rgba(100, 116, 139, 0.08)';
        const gridStep = 40;
        for (let gx = (w / 2) % gridStep; gx < w; gx += gridStep) {
          for (let gy = (h / 2) % gridStep; gy < h; gy += gridStep) {
            ctx.fillRect(gx - 1, gy - 1, 2, 2);
          }
        }

        // 2. Grounds, Greenery & Parking Lot
        for (const g of groundsLocalRef.current) {
          const isParking =
            String(g.feature?.properties?.amenity || '').toLowerCase() === 'parking' ||
            String(g.feature?.properties?.landuse || '').toLowerCase() === 'parking';
          const isFlagPark = String(g.feature?.properties?.name || '').toLowerCase().includes('flag');

          ctx.beginPath();
          for (const r of g.rings) drawPolygonPath(r, w, h, cam);

          if (isParking) {
            ctx.fillStyle = night ? '#1e293b' : '#e5dec9';
            ctx.fill();
            ctx.strokeStyle = night ? '#475569' : '#b8ad96';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // Draw parking bay lines & tree islands when zoomed in
            if (cam.scale > 0.45) {
              ctx.save();
              ctx.strokeStyle = night ? 'rgba(248,250,252,0.22)' : 'rgba(255,255,255,0.8)';
              ctx.lineWidth = Math.max(0.8, 0.35 * cam.scale);
              for (const rz of [384, 405, 426, 447]) {
                for (let sx = -266; sx <= -198; sx += 4.5) {
                  if (sx > -237 && sx < -229) continue;
                  const p1 = worldToScreen(sx, rz - 2.2, w, h, cam);
                  const p2 = worldToScreen(sx, rz + 2.2, w, h, cam);
                  ctx.beginPath();
                  ctx.moveTo(p1.x, p1.y);
                  ctx.lineTo(p2.x, p2.y);
                  ctx.stroke();
                }
              }
              ctx.fillStyle = night ? '#14532d' : '#4ade80';
              for (const iz of [394.5, 415.5, 436.5]) {
                for (const ix of [-256, -240, -224, -206]) {
                  const pt = worldToScreen(ix, iz, w, h, cam);
                  ctx.beginPath();
                  ctx.arc(pt.x, pt.y, Math.max(2, 2.2 * cam.scale), 0, Math.PI * 2);
                  ctx.fill();
                }
              }
              ctx.restore();
            }

            // Parking badge label
            const pCenter = worldToScreen(-233, 417, w, h, cam);
            ctx.save();
            ctx.font = `700 ${Math.max(9, Math.min(13, 10 * cam.scale))}px Inter, sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillStyle = night ? '#93c5fd' : '#1e3a8a';
            ctx.fillText('🅿 SRM-AP Parking', pCenter.x, pCenter.y);
            ctx.restore();
          } else {
            ctx.fillStyle = isFlagPark
              ? (night ? '#0f3825' : '#bbf7d0')
              : (night ? '#0e2824' : '#dcfce7');
            ctx.fill();

            if (isFlagPark) {
              // Flag Park Plaza marker at (-66, 376)
              const fp = worldToScreen(-66, 376, w, h, cam);
              ctx.save();
              ctx.beginPath();
              ctx.arc(fp.x, fp.y, Math.max(4, 6.5 * cam.scale), 0, Math.PI * 2);
              ctx.fillStyle = night ? '#334155' : '#e7dfd3';
              ctx.fill();
              ctx.strokeStyle = '#ff9933';
              ctx.lineWidth = 2;
              ctx.stroke();

              ctx.font = `700 ${Math.max(10, Math.min(14, 11 * cam.scale))}px Inter, sans-serif`;
              ctx.textAlign = 'center';
              ctx.fillStyle = night ? '#fde68a' : '#166534';
              ctx.fillText('🇮🇳 Flag Park', fp.x, fp.y - Math.max(8, 9 * cam.scale));
              ctx.restore();
            }
          }
        }

        // 2b. Gate 1 (Main Entrance) Portal Canopy on SRM College Rd
        {
          const gCenter = worldToScreen(14.0, 452.0, w, h, cam);
          const gW = Math.max(12, 38.0 * cam.scale);
          const gD = Math.max(4, 11.5 * cam.scale);
          ctx.save();
          ctx.translate(gCenter.x, gCenter.y);
          ctx.rotate(-cam.rotation);
          ctx.fillStyle = night ? '#334155' : '#475569';
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 1.8;
          ctx.fillRect(-gW / 2, -gD / 2, gW, gD);
          ctx.strokeRect(-gW / 2, -gD / 2, gW, gD);
          ctx.restore();

          if (showLabelsRef.current) {
            ctx.save();
            ctx.font = `700 ${Math.max(9, Math.min(13, 10.5 * cam.scale))}px Inter, sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillStyle = night ? '#fca5a5' : '#991b1b';
            ctx.fillText('⛩ Gate 1 (Main Entrance)', gCenter.x, gCenter.y + gD / 2 + 12);
            ctx.restore();
          }
        }

        // 2c. Gate 3 (East Academic Entrance) on East Perimeter Rd facing Homi Bhabha
        {
          const gCenter = worldToScreen(185.5, -36.3, w, h, cam);
          const gW = Math.max(10, 16.0 * cam.scale);
          const gD = Math.max(6, 12.0 * cam.scale);
          ctx.save();
          ctx.translate(gCenter.x, gCenter.y);
          ctx.rotate(-cam.rotation);
          // Interlocking paver driveway
          ctx.fillStyle = night ? '#78350f' : '#d4a373';
          ctx.fillRect(-gW / 2, -gD / 2, gW, gD);
          // Security booth
          ctx.fillStyle = night ? '#334155' : '#f8fafc';
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 1.5;
          ctx.fillRect(gW / 4 - 2, -gD / 2 - 3, 8, 7);
          ctx.strokeRect(gW / 4 - 2, -gD / 2 - 3, 8, 7);
          // Gate boundary line
          ctx.strokeStyle = '#2563eb';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(gW / 2, -gD / 2);
          ctx.lineTo(gW / 2, gD / 2);
          ctx.stroke();
          ctx.restore();

          if (showLabelsRef.current) {
            ctx.save();
            ctx.font = `700 ${Math.max(9, Math.min(13, 10.5 * cam.scale))}px Inter, sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillStyle = night ? '#6ee7b7' : '#065f46';
            ctx.fillText('⛩ Gate 3 (East Academic Entrance)', gCenter.x, gCenter.y - gD / 2 - 8);
            ctx.restore();
          }
        }

        // 3. Sports Facilities (pale green / terracotta track / blue courts)
        for (const sp of sportsLocalRef.current) {
          const sportType = String(sp.feature?.properties?.sport || '').toLowerCase();
          ctx.beginPath();
          for (const r of sp.rings) drawPolygonPath(r, w, h, cam);
          if (sportType === 'running') {
            ctx.fillStyle = night ? '#7f1d1d' : '#fca5a5';
          } else if (sportType === 'cricket') {
            ctx.fillStyle = night ? '#78350f' : '#fde68a';
          } else if (sportType === 'tennis' || sportType === 'basketball') {
            ctx.fillStyle = night ? '#1e3a8a' : '#bae6fd';
          } else {
            ctx.fillStyle = night ? '#14532d' : '#bbf7d0';
          }
          ctx.fill();
          ctx.strokeStyle = night ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.75)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        // 4. Main Campus Roads (wider, muted grey paths with rounded caps)
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (const road of roadsLocalRef.current) {
          ctx.beginPath();
          road.points.forEach((p, idx) => {
            const sp = worldToScreen(p.x, p.z, w, h, cam);
            if (idx === 0) ctx.moveTo(sp.x, sp.y);
            else ctx.lineTo(sp.x, sp.y);
          });
          ctx.strokeStyle = night ? '#334155' : '#cbd5e1';
          ctx.lineWidth = Math.max(5, Math.min(16, 7.5 * cam.scale));
          ctx.stroke();

          ctx.strokeStyle = night ? '#1e293b' : '#e2e8f0';
          ctx.lineWidth = Math.max(2, Math.min(8, 3.5 * cam.scale));
          ctx.stroke();
        }

        // 5. Pedestrian Paths & Walkable Connectors
        for (const path of pathsLocalRef.current) {
          const isConnector = String(path.props?.highway || '') === 'footway' && path.points.length <= 3;
          ctx.beginPath();
          path.points.forEach((p, idx) => {
            const sp = worldToScreen(p.x, p.z, w, h, cam);
            if (idx === 0) ctx.moveTo(sp.x, sp.y);
            else ctx.lineTo(sp.x, sp.y);
          });
          if (isConnector) {
            ctx.setLineDash([4, 5]);
            ctx.strokeStyle = night ? 'rgba(148, 163, 184, 0.35)' : 'rgba(100, 116, 139, 0.45)';
            ctx.lineWidth = Math.max(1.5, 1.8 * cam.scale);
          } else {
            ctx.setLineDash([]);
            ctx.strokeStyle = night ? '#475569' : '#f8fafc';
            ctx.lineWidth = Math.max(2.5, Math.min(7, 3.2 * cam.scale));
          }
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // 6. Buildings (Soft filled shapes + subtle game-map drop shadows + category colors)
        const selectedLower = (selectedNameRef.current || '').toLowerCase();
        for (const b of buildingsLocalRef.current) {
          const isSelected =
            selectedLower.length > 0 &&
            (b.name.toLowerCase().includes(selectedLower) || selectedLower.includes(b.name.toLowerCase()));
          const palette = CAMPUS_CATEGORY_COLORS[b.category];

          ctx.save();
          ctx.beginPath();
          for (const r of b.rings) drawPolygonPath(r, w, h, cam);

          ctx.shadowColor = isSelected
            ? SELECTED_DESTINATION_COLOR.glow
            : night
            ? 'rgba(0, 0, 0, 0.55)'
            : 'rgba(15, 23, 42, 0.16)';
          ctx.shadowBlur = isSelected ? 18 : 10;
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = isSelected ? 6 : 4;

          ctx.fillStyle = isSelected
            ? SELECTED_DESTINATION_COLOR.fill
            : night
            ? palette.fillNight
            : palette.fillDay;
          ctx.fill();
          ctx.restore();

          // Subtle top-face highlight / selected accent border
          ctx.beginPath();
          for (const r of b.rings) drawPolygonPath(r, w, h, cam);
          ctx.strokeStyle = isSelected
            ? SELECTED_DESTINATION_COLOR.stroke
            : night
            ? 'rgba(255, 255, 255, 0.12)'
            : 'rgba(255, 255, 255, 0.85)';
          ctx.lineWidth = isSelected ? 3 : 1.2;
          ctx.stroke();
        }

        // 7. Active Navigation Route (Bright blue with soft glow + directional arrows)
        const route = activeRouteRef.current;
        const userLoc = currentUserLocationRef.current;
        if (route && route.coordinates && route.coordinates.length >= 2) {
          const routeCoords: [number, number][] = userLoc
            ? [[userLoc.lat, userLoc.lng], ...route.coordinates]
            : route.coordinates;
          const screenPts = routeCoords.map(([lat, lng]) => {
            const loc = latLngToLocal(lat, lng);
            return worldToScreen(loc.x, loc.z, w, h, cam);
          });

          // Soft outer glow
          ctx.beginPath();
          screenPts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
          ctx.lineWidth = 14;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.stroke();

          // Bright blue core route
          ctx.beginPath();
          screenPts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          ctx.strokeStyle = '#0284c7';
          ctx.lineWidth = 5.5;
          ctx.stroke();

          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          // Directional arrows along route
          let accumDist = 0;
          for (let i = 0; i < screenPts.length - 1; i++) {
            const p1 = screenPts[i];
            const p2 = screenPts[i + 1];
            const segLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);
            if (segLen < 8) continue;
            const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);
            for (let d = 18 - (accumDist % 32); d < segLen - 8; d += 32) {
              const t = d / segLen;
              const ax = p1.x + (p2.x - p1.x) * t;
              const ay = p1.y + (p2.y - p1.y) * t;
              ctx.save();
              ctx.translate(ax, ay);
              ctx.rotate(ang);
              ctx.beginPath();
              ctx.moveTo(-4, -3.5);
              ctx.lineTo(4, 0);
              ctx.lineTo(-4, 3.5);
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 2;
              ctx.stroke();
              ctx.restore();
            }
            accumDist += segLen;
          }

          // Origin Pin (User)
          const start = screenPts[0];
          ctx.beginPath();
          ctx.arc(start.x, start.y, 11, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(start.x, start.y, 6, 0, Math.PI * 2);
          ctx.fillStyle = '#0284c7';
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          // Destination Pin
          const end = screenPts[screenPts.length - 1];
          ctx.save();
          ctx.translate(end.x, end.y);
          ctx.shadowColor = 'rgba(0,0,0,0.35)';
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(0, -14, 10, Math.PI, 0, false);
          ctx.lineTo(0, 0);
          ctx.closePath();
          ctx.fillStyle = '#e11d48';
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, -14, 4, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.restore();
        }

        // 7.5. Live User GPS Location & Directional Arrow
        if (userLoc) {
          const uWorld = latLngToLocal(userLoc.lat, userLoc.lng);
          const uScreen = worldToScreen(uWorld.x, uWorld.z, w, h, cam);
          const pulse = 1 + Math.sin(performance.now() * 0.005) * 0.25;

          // Pulsing accuracy halo
          ctx.beginPath();
          ctx.arc(uScreen.x, uScreen.y, 16 * pulse, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
          ctx.fill();

          // Compute arrow angle: use GPS heading if available, else point toward next route waypoint
          let arrowAngle = -Math.PI / 2;
          if (typeof userLoc.heading === 'number' && !Number.isNaN(userLoc.heading)) {
            arrowAngle = ((userLoc.heading - 90) * Math.PI) / 180 + cam.rotation;
          } else if (route && route.coordinates && route.coordinates.length >= 1) {
            const nextWorld = latLngToLocal(route.coordinates[0][0], route.coordinates[0][1]);
            const nextScreen = worldToScreen(nextWorld.x, nextWorld.z, w, h, cam);
            if (Math.hypot(nextScreen.x - uScreen.x, nextScreen.y - uScreen.y) > 4) {
              arrowAngle = Math.atan2(nextScreen.y - uScreen.y, nextScreen.x - uScreen.x);
            }
          }

          // Directional Navigation Arrow
          ctx.save();
          ctx.translate(uScreen.x, uScreen.y);
          ctx.rotate(arrowAngle);
          ctx.beginPath();
          ctx.moveTo(13, 0);
          ctx.lineTo(-8, -8);
          ctx.lineTo(-4, 0);
          ctx.lineTo(-8, 8);
          ctx.closePath();
          ctx.fillStyle = '#38bdf8';
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        }

        // 8. Smart Zoom-Based Building & Verified Destination Labels (with collision avoidance)
        if (showLabelsRef.current) {
          const placedBoxes: { x1: number; y1: number; x2: number; y2: number }[] = [];
          const isFar = cam.scale < 1.15;
          const isClose = cam.scale >= 2.2;

          const tryPlacePill = (
            text: string,
            sx: number,
            sy: number,
            dotColor: string,
            forceVisible = false
          ) => {
            if (sx < -40 || sx > w + 40 || sy < -20 || sy > h + 20) return;
            ctx.font = '700 11px Inter, system-ui, sans-serif';
            const textW = ctx.measureText(text).width;
            const pillW = textW + 24;
            const pillH = 22;
            const x1 = sx - pillW / 2;
            const y1 = sy - pillH / 2;
            const x2 = x1 + pillW;
            const y2 = y1 + pillH;

            if (!forceVisible) {
              for (const box of placedBoxes) {
                if (x1 < box.x2 + 6 && x2 > box.x1 - 6 && y1 < box.y2 + 4 && y2 > box.y1 - 4) {
                  return; // Skip overlapping label
                }
              }
            }

            placedBoxes.push({ x1, y1, x2, y2 });

            ctx.save();
            ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
            ctx.shadowBlur = 6;
            ctx.shadowOffsetY = 2;
            ctx.fillStyle = forceVisible ? '#f59e0b' : 'rgba(11, 19, 36, 0.88)';
            ctx.beginPath();
            ctx.roundRect(x1, y1, pillW, pillH, 11);
            ctx.fill();
            ctx.restore();

            // Category Dot
            ctx.beginPath();
            ctx.arc(x1 + 10, sy, 3.5, 0, Math.PI * 2);
            ctx.fillStyle = forceVisible ? '#0f172a' : dotColor;
            ctx.fill();

            // Label Text
            ctx.fillStyle = forceVisible ? '#0f172a' : '#f8fafc';
            ctx.textBaseline = 'middle';
            ctx.textAlign = 'left';
            ctx.fillText(text, x1 + 17, sy + 0.5);
          };

          // Always prioritize selected building label
          for (const b of buildingsLocalRef.current) {
            const isSelected =
              selectedLower.length > 0 &&
              (b.name.toLowerCase().includes(selectedLower) || selectedLower.includes(b.name.toLowerCase()));
            if (isSelected) {
              const sp = worldToScreen(b.center.x, b.center.z, w, h, cam);
              tryPlacePill(b.name, sp.x, sp.y, SELECTED_DESTINATION_COLOR.fill, true);
            }
          }

          // Verified faculty, lab, and equipment pins at close zoom
          if (isClose && verifiedDestsRef.current.length > 0) {
            for (const d of verifiedDestsRef.current) {
              if (d.status !== 'verified' || typeof d.lat !== 'number' || typeof d.lng !== 'number') continue;
              const loc = latLngToLocal(d.lat, d.lng);
              const sp = worldToScreen(loc.x, loc.z, w, h, cam);
              const dotColor =
                d.category === 'faculty' ? '#10b981' : d.category === 'lab' ? '#a855f7' : '#f59e0b';
              tryPlacePill(d.title, sp.x, sp.y, dotColor, false);
            }
          }

          // Building labels filtered by zoom tier
          for (const b of buildingsLocalRef.current) {
            if (isFar && !b.isMajor) continue;
            const sp = worldToScreen(b.center.x, b.center.z, w, h, cam);
            const accent = CAMPUS_CATEGORY_COLORS[b.category].accent;
            tryPlacePill(b.name, sp.x, sp.y, accent, false);
          }
        }

        ctx.restore();
      };

      render();

      // Pointer / Mouse / Wheel Controls
      let isDragging = false;
      let isCtrlPanActive = false;
      let startX = 0;
      let startY = 0;
      let lastX = 0;
      let lastY = 0;

      const onMouseDown = (e: MouseEvent) => {
        isDragging = true;
        startX = e.clientX;
        startY = e.clientY;
        lastX = e.clientX;
        lastY = e.clientY;
      };

      const onMouseMove = (e: MouseEvent) => {
        // Ctrl + Cursor Move: pan the 2D map pane smoothly with cursor movement
        if (e.ctrlKey && !isDragging && e.target === canvas) {
          if (!isCtrlPanActive) {
            isCtrlPanActive = true;
            lastX = e.clientX;
            lastY = e.clientY;
            return;
          }
          const dx = e.clientX - lastX;
          const dy = e.clientY - lastY;
          lastX = e.clientX;
          lastY = e.clientY;

          const c = Math.cos(-targetCamRef.current.rotation);
          const s = Math.sin(-targetCamRef.current.rotation);
          const wxDelta = (dx * c - dy * s) / targetCamRef.current.scale;
          const wzDelta = (dx * s + dy * c) / targetCamRef.current.scale;

          targetCamRef.current.x -= wxDelta;
          targetCamRef.current.z -= wzDelta;
          return;
        }
        if (!e.ctrlKey) {
          isCtrlPanActive = false;
        }

        if (!isDragging) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;

        const c = Math.cos(-targetCamRef.current.rotation);
        const s = Math.sin(-targetCamRef.current.rotation);
        const wxDelta = (dx * c - dy * s) / targetCamRef.current.scale;
        const wzDelta = (dx * s + dy * c) / targetCamRef.current.scale;

        targetCamRef.current.x -= wxDelta;
        targetCamRef.current.z -= wzDelta;
      };

      const onMouseUp = (e: MouseEvent) => {
        if (!isDragging) return;
        isDragging = false;

        const dragDist = Math.hypot(e.clientX - startX, e.clientY - startY);
        if (dragDist < 5) {
          const rect = canvas.getBoundingClientRect();
          const sx = e.clientX - rect.left;
          const sy = e.clientY - rect.top;
          const worldPt = screenToWorld(sx, sy, rect.width, rect.height, camRef.current);

          if (onMapClickRef.current) {
            const latLng = localToLatLng(worldPt.x, worldPt.z);
            onMapClickRef.current(latLng.lat, latLng.lng);
          }

          for (const b of buildingsLocalRef.current) {
            if (b.rings.some((r) => pointInPolygon(worldPt.x, worldPt.z, r))) {
              onSelectBuildingRef.current(b.name, b.feature);
              break;
            }
          }
        }
      };

      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;

        const beforeWorld = screenToWorld(sx, sy, rect.width, rect.height, targetCamRef.current);
        const zoomFactor = e.deltaY > 0 ? 0.88 : 1.14;
        const nextScale = Math.max(0.4, Math.min(7.0, targetCamRef.current.scale * zoomFactor));

        targetCamRef.current.scale = nextScale;
        const afterWorld = screenToWorld(sx, sy, rect.width, rect.height, targetCamRef.current);
        targetCamRef.current.x += beforeWorld.x - afterWorld.x;
        targetCamRef.current.z += beforeWorld.z - afterWorld.z;
      };

      canvas.addEventListener('mousedown', onMouseDown);
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
      canvas.addEventListener('wheel', onWheel, { passive: false });

      return () => {
        cancelAnimationFrame(animId);
        canvas.removeEventListener('mousedown', onMouseDown);
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
        canvas.removeEventListener('wheel', onWheel);
      };
    }, []);

    return (
      <div ref={containerRef} className="w-full h-full relative overflow-hidden select-none">
        <canvas ref={canvasRef} className="w-full h-full block cursor-grab active:cursor-grabbing" />
      </div>
    );
  }
);
