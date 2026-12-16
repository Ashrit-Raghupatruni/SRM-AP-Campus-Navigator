import React, { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import {
  Search,
  Box,
  Map as MapIcon,
  Navigation,
  Lock,
  Unlock,
  Footprints,
  Eye,
  EyeOff,
  User,
  Clock,
  Shield,
  Beaker,
  Cpu,
  MapPin,
  Plus,
  Minus,
  Compass,
  Crosshair,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  SlidersHorizontal,
  ChevronDown,
} from 'lucide-react';
import { CampusMap2D, CampusMap2DHandle } from './components/map/CampusMap2D';
import type { CampusMap3DHandle } from './components/map3d/CampusMap3D';
import { CampusLabel } from './types/campus';
import { getBuildingFloors } from './core/geometry3d/BuildingSpecs';
import { FloorSelector } from './components/map/FloorSelector';
import { TimeControlBar } from './components/solar/TimeControlBar';
import { SearchModal, SearchCategory } from './components/directory/SearchModal';
import { NavigationSheet } from './components/navigation/NavigationSheet';
import { BlockInspectionSheet } from './components/directory/BlockInspectionSheet';
import { AddLocationModal } from './components/contribution/AddLocationModal';
import { AdminReviewModal } from './components/admin/AdminReviewModal';
import { CampusEngineLoading, LoadingTaskStatus } from './components/loading/CampusEngineLoading';
import { IDBCacheStorage } from './core/cache/idbStorage';
import { CampusApiClient } from './core/api';
import { getSolarTimes, formatTime } from './core/solar';
import { PedestrianGraph } from './core/routing';
import { CampusSearchIndex, SearchResultItem } from './core/search';
import { RouteResult } from './types/campus';
import { GeolocationService, UserLocation } from './core/geolocation';

// Lazy load Three.js 3D Viewport for instantaneous initial bundle loading
const LazyCampusMap3D = React.lazy(() =>
  import('./components/map3d/CampusMap3D').then((m) => ({ default: m.CampusMap3D }))
);

export default function App() {
  // GeoJSON Data (Progressively Loaded in Stages)
  const [buildingsData, setBuildingsData] = useState<any>(null);
  const [pathsData, setPathsData] = useState<any>(null);
  const [roadsData, setRoadsData] = useState<any>(null);
  const [groundsData, setGroundsData] = useState<any>(null);
  const [sportsData, setSportsData] = useState<any>(null);
  const [roomsData, setRoomsData] = useState<any>(null);
  const [facultyData, setFacultyData] = useState<any[]>([]);

  // Progressive Loading State
  const [loadingStatus, setLoadingStatus] = useState<LoadingTaskStatus>({
    mapOverview: false,
    academicBlocks: false,
    navigationGraph: false,
    facultyDirectory: false,
    roomDetails: false,
  });

  // Navigation & View Mode
  const map2DRef = useRef<CampusMap2DHandle>(null);
  const map3DRef = useRef<CampusMap3DHandle>(null);
  const [map2DRotation, setMap2DRotation] = useState<number>(-Math.PI / 2);
  const [viewMode, setViewMode] = useState<'3D' | '2D'>('3D');
  const [selectedFloor, setSelectedFloor] = useState<number | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [searchCategory, setSearchCategory] = useState<SearchCategory>('all');
  const [dbBlocks, setDbBlocks] = useState<Array<{ id: string; name: string; lat: number; lng: number }>>([]);
  const [isBlocksLoading, setIsBlocksLoading] = useState(false);

  useEffect(() => {
    if (isSearchOpen && searchCategory === 'block' && dbBlocks.length === 0) {
      setIsBlocksLoading(true);
      fetch('/api/blocks')
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((data) => {
          if (Array.isArray(data?.blocks)) setDbBlocks(data.blocks);
        })
        .catch(() => {})
        .finally(() => setIsBlocksLoading(false));
    }
  }, [isSearchOpen, searchCategory, dbBlocks.length]);
  const [activeFilter, setActiveFilter] = useState<string>('All');
  const [isAngleLocked, setIsAngleLocked] = useState(false);
  const [isWalkMode, setIsWalkMode] = useState(false);
  const [walkPov, setWalkPov] = useState<'1st' | '3rd'>('1st');
  const [isTimePickerOpen, setIsTimePickerOpen] = useState(false);

  // Community Contribution & Admin Verification State
  const [contributionTarget, setContributionTarget] = useState<SearchResultItem | null>(null);
  const [isPickingMapPin, setIsPickingMapPin] = useState(false);
  const [pinnedCoords, setPinnedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [isAdminReviewOpen, setIsAdminReviewOpen] = useState(false);
  const [indexVersion, setIndexVersion] = useState(0);

  // Projected 3D building labels
  const [campusLabels, setCampusLabels] = useState<CampusLabel[]>([]);
  const [showLabels, setShowLabels] = useState<boolean>(false);

  // Active navigation & user location
  const [currentUserLocation, setCurrentUserLocation] = useState<UserLocation | null>(null);
  const [activeRoute, setActiveRoute] = useState<RouteResult | null>(null);
  const [navigationTargetName, setNavigationTargetName] = useState<string>('');
  const [selectedBuilding, setSelectedBuilding] = useState<{ name: string; feature: any } | null>(null);

  // Solar & Local Time Engine
  const [simulatedTime, setSimulatedTime] = useState<Date>(new Date());
  const [isLiveTime, setIsLiveTime] = useState<boolean>(true);

  // A* Routing Graph & Search Index
  const routingGraph = useMemo(() => new PedestrianGraph(), []);
  const searchIndex = useMemo(() => new CampusSearchIndex(), []);

  // Fast GeoJSON Signature helper to prevent redundant React state churn and scene rebuilds
  const appliedBuildingSigRef = useRef<string>('');
  const appliedPathSigRef = useRef<string>('');
  const appliedRoadSigRef = useRef<string>('');
  const appliedGroundSigRef = useRef<string>('');
  const appliedSportSigRef = useRef<string>('');

  const computeGeoJSONSignature = (geojson: any): string => {
    if (!geojson || !geojson.features || !Array.isArray(geojson.features)) return '';
    const len = geojson.features.length;
    if (len === 0) return '0';
    const first = geojson.features[0];
    const last = geojson.features[len - 1];
    const mid = geojson.features[Math.floor(len / 2)];
    return `${len}_${first.id || first.properties?.name || ''}_${mid.id || ''}_${last.id || last.properties?.name || ''}`;
  };

  // Initialize Geolocation Tracking
  useEffect(() => {
    const stopTracking = GeolocationService.startTracking((loc: UserLocation) => {
      setCurrentUserLocation(loc);
    });
    return () => {
      stopTracking();
    };
  }, []);

  // Update clock every second in live mode
  useEffect(() => {
    if (!isLiveTime) return;
    const interval = setInterval(() => {
      setSimulatedTime(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, [isLiveTime]);

  const solarInfo = useMemo(() => getSolarTimes(simulatedTime), [simulatedTime]);

  // Progressive Campus Data Loading Pipeline (Stages 1-4)
  useEffect(() => {
    let isMounted = true;

    async function loadProgressiveCampus() {
      try {
        // Check IndexedDB first for instant return
        const cachedOverview = await IDBCacheStorage.get<any>('srmap_core_overview');
        if (cachedOverview && isMounted) {
          if (cachedOverview.buildings) {
            appliedBuildingSigRef.current = computeGeoJSONSignature(cachedOverview.buildings);
            setBuildingsData(cachedOverview.buildings);
          }
          if (cachedOverview.paths) {
            appliedPathSigRef.current = computeGeoJSONSignature(cachedOverview.paths);
            setPathsData(cachedOverview.paths);
          }
          if (cachedOverview.roads) {
            appliedRoadSigRef.current = computeGeoJSONSignature(cachedOverview.roads);
            setRoadsData(cachedOverview.roads);
          }
          if (cachedOverview.grounds) {
            appliedGroundSigRef.current = computeGeoJSONSignature(cachedOverview.grounds);
            setGroundsData(cachedOverview.grounds);
          }
          if (cachedOverview.sports) {
            appliedSportSigRef.current = computeGeoJSONSignature(cachedOverview.sports);
            setSportsData(cachedOverview.sports);
          }

          setLoadingStatus((prev) => ({ ...prev, mapOverview: true, academicBlocks: true }));
          if (cachedOverview.paths) {
            routingGraph.loadFromGeoJSON(cachedOverview.paths, cachedOverview.roads);
            setLoadingStatus((prev) => ({ ...prev, navigationGraph: true }));
          }
        }

        // Fetch fresh GIS overview assets
        const [bRes, pRes, rRes, gRes, sRes] = await Promise.all([
          fetch('/data/buildings.geojson').then((r) => r.json()).catch(() => null),
          fetch('/data/paths.geojson').then((r) => r.json()).catch(() => null),
          fetch('/data/roads.geojson').then((r) => r.json()).catch(() => null),
          fetch('/data/grounds.geojson').then((r) => r.json()).catch(() => null),
          fetch('/data/sports.geojson').then((r) => r.json()).catch(() => null),
        ]);

        if (!isMounted) return;

        // Compare signatures before invoking state setters to avoid duplicate React re-renders & 3D rebuilds
        const newBSig = computeGeoJSONSignature(bRes);
        if (bRes && newBSig !== appliedBuildingSigRef.current) {
          appliedBuildingSigRef.current = newBSig;
          setBuildingsData(bRes);
        }

        const newPSig = computeGeoJSONSignature(pRes);
        if (pRes && newPSig !== appliedPathSigRef.current) {
          appliedPathSigRef.current = newPSig;
          setPathsData(pRes);
        }

        const newRSig = computeGeoJSONSignature(rRes);
        if (rRes && newRSig !== appliedRoadSigRef.current) {
          appliedRoadSigRef.current = newRSig;
          setRoadsData(rRes);
        }

        const newGSig = computeGeoJSONSignature(gRes);
        if (gRes && newGSig !== appliedGroundSigRef.current) {
          appliedGroundSigRef.current = newGSig;
          setGroundsData(gRes);
        }

        const newSSig = computeGeoJSONSignature(sRes);
        if (sRes && newSSig !== appliedSportSigRef.current) {
          appliedSportSigRef.current = newSSig;
          setSportsData(sRes);
        }

        // Cache in IDB for instant subsequent visits
        IDBCacheStorage.set('srmap_core_overview', {
          buildings: bRes,
          paths: pRes,
          roads: rRes,
          grounds: gRes,
          sports: sRes,
        });

        setLoadingStatus((prev) => ({
          ...prev,
          mapOverview: true,
          academicBlocks: true,
        }));

        // Stage 2: Ingest Pedestrian Routing Graph (loadFromGeoJSON has its own signature guard)
        if (pRes) {
          routingGraph.loadFromGeoJSON(pRes, rRes);
          setLoadingStatus((prev) => ({ ...prev, navigationGraph: true }));
        }

        // Stage 3 & 4: Background Data Enrichment (Labs, Faculty Directory & Neon Verified Overrides)
        CampusApiClient.getCachedDestinations().then((cached) => {
          if (!isMounted || cached.length === 0) return;
          searchIndex.loadBackendDestinations(cached);
          setIndexVersion((v) => v + 1);
        });

        CampusApiClient.fetchDestinations().then((rows) => {
          if (!isMounted) return;
          searchIndex.loadBackendDestinations(rows);
          setIndexVersion((v) => v + 1);
        });

        // Reset: skip static pre-seeded faculty/rooms JSON so users add fresh destinations
        setFacultyData([]);
        setLoadingStatus((prev) => ({ ...prev, facultyDirectory: true, roomDetails: true }));
      } catch (err) {
        console.error('Failed to load campus GIS assets:', err);
      }
    }

    loadProgressiveCampus();

    let unsubscribeRealtime = () => {};
    CampusApiClient.subscribeDestinations((rows) => {
      if (!isMounted) return;
      searchIndex.loadBackendDestinations(rows);
      setIndexVersion((v) => v + 1);
    }).then((unsub) => {
      unsubscribeRealtime = unsub;
    });

    return () => {
      isMounted = false;
      unsubscribeRealtime();
    };
  }, [routingGraph, searchIndex]);

  const navigateToLocation = (
    targetLat: number,
    targetLng: number,
    targetName: string,
    extraSteps: { instruction: string; distanceMeters: number; lat: number; lng: number }[] = []
  ) => {
    const originLat = currentUserLocation ? currentUserLocation.lat : 16.4635;
    const originLng = currentUserLocation ? currentUserLocation.lng : 80.5065;
    const route = routingGraph.findRoute(originLat, originLng, targetLat, targetLng);
    if (route) {
      setActiveRoute({
        ...route,
        steps: [...route.steps, ...extraSteps],
      });
      setNavigationTargetName(targetName);
    }
  };

  const navigateToDestinationItem = (item: SearchResultItem) => {
    if (item.status !== 'verified') return;

    let targetLat = item.lat;
    let targetLng = item.lng;
    let targetBlock = item.block;
    let targetFloor = item.floor;

    // Equipment without direct coordinates falls back to its parent Lab location
    if ((typeof targetLat !== 'number' || typeof targetLng !== 'number') && item.parentLabId) {
      const parentLab = searchIndex.getById(item.parentLabId);
      if (parentLab && typeof parentLab.lat === 'number' && typeof parentLab.lng === 'number') {
        targetLat = parentLab.lat;
        targetLng = parentLab.lng;
        targetBlock = parentLab.block;
        targetFloor = parentLab.floor;
      }
    }

    if (typeof targetLat !== 'number' || typeof targetLng !== 'number') return;

    const indoorSteps: { instruction: string; distanceMeters: number; lat: number; lng: number }[] = [];
    const floorText = typeof targetFloor === 'number' ? (targetFloor === 0 ? 'Ground Floor' : `Floor ${targetFloor}`) : '';
    const cabinText = item.cabinNumber ? ` (${item.cabinNumber})` : '';
    indoorSteps.push({
      instruction: `Enter ${targetBlock}${floorText ? ` → Go to ${floorText}` : ''}${cabinText}`,
      distanceMeters: 10,
      lat: targetLat,
      lng: targetLng,
    });
    if (item.directionsNote) {
      indoorSteps.push({
        instruction: `Directions: ${item.directionsNote}`,
        distanceMeters: 5,
        lat: targetLat,
        lng: targetLng,
      });
    }

    navigateToLocation(targetLat, targetLng, item.title, indoorSteps);
  };

  const blockOptions = useMemo(() => {
    if (!buildingsData?.features) return [];
    const seen = new Set<string>();
    const list: { id: string; name: string; lat: number; lng: number }[] = [];
    for (let i = 0; i < buildingsData.features.length; i++) {
      const f = buildingsData.features[i];
      const name = f.properties?.name;
      const ring = f.geometry?.coordinates?.[0];
      if (!name || !Array.isArray(ring) || ring.length === 0 || seen.has(name)) continue;
      seen.add(name);
      let sumLng = 0;
      let sumLat = 0;
      for (const [lng, lat] of ring) {
        sumLng += lng;
        sumLat += lat;
      }
      list.push({
        id: f.properties?.['@id'] || f.id || `block_${i}`,
        name,
        lat: sumLat / ring.length,
        lng: sumLng / ring.length,
      });
    }
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [buildingsData]);

  const labOptions = useMemo(
    () => searchIndex.items.filter((i) => i.category === 'lab'),
    [searchIndex, indexVersion]
  );

  const missingCount = useMemo(
    () => searchIndex.items.filter((i) => i.status === 'missing').length,
    [searchIndex, indexVersion]
  );

  const categories = [
    { name: 'All', color: '#f59e0b' },
    { name: 'Academic', color: '#38bdf8' },
    { name: 'Hostels', color: '#ec4899' },
    { name: 'Food', color: '#f97316' },
    { name: 'Shops', color: '#a855f7' },
    { name: 'Sports', color: '#10b981' },
    { name: 'Health', color: '#ef4444' },
    { name: 'Useful spots', color: '#06b6d4' },
  ];

  return (
    <div className="relative w-screen h-dvh overflow-hidden touch-none overscroll-none font-sans select-none bg-[#040810] text-slate-100">
      {/* 2D or 3D Map Viewport */}
      <div className="absolute inset-0">
        <div className="w-full h-full">
          <Suspense fallback={<CampusEngineLoading status={loadingStatus} />}>
            <LazyCampusMap3D
              ref={map3DRef}
              buildingsGeoJSON={buildingsData}
              pathsGeoJSON={pathsData}
              roadsGeoJSON={roadsData}
              groundsGeoJSON={groundsData}
              sportsGeoJSON={sportsData}
              solarInfo={solarInfo}
              activeRoute={activeRoute}
              activeFilter={activeFilter}
              isWalkMode={isWalkMode}
              walkPov={walkPov}
              isAngleLocked={isAngleLocked}
              is2DLocked={viewMode === '2D'}
              selectedBuildingName={selectedBuilding?.name || navigationTargetName || null}
              currentUserLocation={currentUserLocation}
              onSelectBuilding={(name, feature) => {
                setSelectedBuilding((prev) => {
                  const next = prev?.name === name ? null : { name, feature };
                  if (!next) setNavigationTargetName('');
                  return next;
                });
              }}
              onLabelsUpdate={setCampusLabels}
            />
          </Suspense>
        </div>
      </div>

      {/* Floating 3D Building Pills across 3D screen space */}
      {viewMode === '3D' && !isWalkMode && (showLabels || selectedBuilding || navigationTargetName) && (
        <div className="absolute inset-0 pointer-events-none z-20">
          {campusLabels.map((lbl) => {
            if (!lbl.visible) return null;
            if (!showLabels) {
              const target = (selectedBuilding?.name || navigationTargetName || '')
                .replace(/\s*\([^)]*\)/g, '')
                .trim()
                .toLowerCase();
              const lblClean = lbl.name.replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
              if (!target || (lblClean !== target && !lblClean.includes(target) && !target.includes(lblClean))) {
                return null;
              }
            }
            if (activeFilter !== 'All' && lbl.category !== activeFilter) return null;

            return (
              <div
                key={lbl.id}
                style={{
                  transform: `translate3d(${lbl.screenX}px, ${lbl.screenY}px, 0) translate(-50%, -100%)`,
                }}
                onClick={() => setSelectedBuilding({ name: lbl.name.replace(/\s*\(\d+F\)$/, ''), feature: null })}
                className="absolute pointer-events-auto cursor-pointer group transition-transform duration-75 hover:scale-110"
              >
                <div className="flex items-center gap-1.5 bg-[#09101d]/90 hover:bg-[#0f172a] border border-cyan-500/30 hover:border-cyan-400 text-slate-200 hover:text-white px-2.5 py-1 rounded-full text-[11px] font-bold shadow-xl backdrop-blur-md">
                  <span
                    className="w-2 h-2 rounded-full flex-shrink-0 animate-pulse"
                    style={{ backgroundColor: lbl.color }}
                  />
                  <span className="whitespace-nowrap tracking-wide">{lbl.name}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Top Left Title Card (Exact IITK 3D Card Style) */}
      <div className="absolute top-4 left-4 z-40 pointer-events-auto flex flex-col gap-2">
        <div className="bg-[#0b1324]/90 backdrop-blur-xl border border-slate-700/60 rounded-2xl p-3.5 shadow-2xl flex flex-col gap-0.5 min-w-[200px]">
          <div className="flex items-center gap-2">
            <h1 className="text-base font-extrabold tracking-tight text-white">
              SRM AP <span className="text-amber-400 font-bold">in 3D</span>
            </h1>
          </div>
          <div className="text-[11px] text-slate-400 flex items-center gap-1">
            <span>Production Campus Navigator</span> • <span className="text-amber-400 font-medium">Verified</span>
          </div>
        </div>

        {/* Left Side Building Details Card - Positioned Directly under "SRM AP in 3D" */}
        {selectedBuilding && (
          <div className="w-80 sm:w-96 max-h-[calc(100vh-160px)] z-50">
            <BlockInspectionSheet
              buildingName={selectedBuilding.name}
              properties={
                selectedBuilding.feature?.properties || {
                  levels: getBuildingFloors(selectedBuilding.name),
                }
              }
              destinations={searchIndex.items.filter((item) => {
                const bName = selectedBuilding.name.toLowerCase();
                const itemBlock = (item.block || '').toLowerCase();
                return itemBlock !== 'location unavailable' && (itemBlock.includes(bName) || bName.includes(itemBlock));
              })}
              onClose={() => {
                setSelectedBuilding(null);
                setNavigationTargetName('');
              }}
              onNavigateTo={(item) => navigateToDestinationItem(item)}
              onAddLocation={(item) => {
                setPinnedCoords(null);
                setContributionTarget(item);
              }}
            />
          </div>
        )}
      </div>

      {/* Top Right Primary "Navigate to" Bar & Quick Categories */}
      <div className="absolute top-3 right-3 md:top-4 md:right-4 z-40 flex flex-col items-end gap-2 pointer-events-auto">
        <div className="flex items-center gap-1.5 md:gap-2">
          <button
            onClick={() => {
              setSearchCategory('faculty');
              setIsSearchOpen(true);
            }}
            className="hidden md:flex items-center gap-1.5 px-3 py-2.5 rounded-2xl bg-[#0b1324]/90 backdrop-blur-xl border border-slate-700/60 hover:border-emerald-400 text-slate-200 font-bold text-xs transition-all shadow-lg cursor-pointer"
            title="Search Faculty"
          >
            <User className="w-4 h-4 text-emerald-400" />
            <span>Search Faculty</span>
          </button>

          {/* Mobile Dropdown Toggle for Filters & Quick Actions */}
          <button
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
            className={`md:hidden flex items-center gap-1 px-3 py-2.5 rounded-2xl backdrop-blur-xl border font-bold text-xs transition-all shadow-lg cursor-pointer ${
              isMobileMenuOpen
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-[#0b1324]/90 border-slate-700/60 text-slate-200'
            }`}
            title="Menu & Filters"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isMobileMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          <button
            onClick={() => {
              setSearchCategory('block');
              setIsSearchOpen(true);
            }}
            className="hidden md:flex items-center gap-1.5 px-3 py-2.5 rounded-2xl bg-[#0b1324]/90 backdrop-blur-xl border border-slate-700/60 hover:border-amber-400 text-slate-200 font-bold text-xs transition-all shadow-lg cursor-pointer"
            title="Search Campus Blocks"
          >
            <Search className="w-4 h-4 text-amber-400" />
            <span>Search Block</span>
          </button>

          <button
            onClick={() => setShowLabels((prev) => !prev)}
            className={`hidden md:flex items-center gap-1.5 px-3 py-2.5 rounded-2xl backdrop-blur-xl border font-bold text-xs transition-all shadow-lg cursor-pointer ${
              showLabels
                ? 'bg-[#0b1324]/90 border-slate-700/60 hover:border-amber-400 text-slate-200'
                : 'bg-amber-500/20 border-amber-400 text-amber-300'
            }`}
            title={showLabels ? 'Hide all block and building labels' : 'Unhide all block and building labels'}
          >
            {showLabels ? <EyeOff className="w-4 h-4 text-slate-300" /> : <Eye className="w-4 h-4 text-amber-400" />}
            <span className="hidden sm:inline">{showLabels ? 'Hide Labels' : 'Show Labels'}</span>
          </button>
        </div>

        {/* Mobile Collapsible Dropdown Panel */}
        {isMobileMenuOpen && (
          <div className="md:hidden w-[calc(100vw-1.5rem)] max-w-sm bg-[#0b1324]/95 backdrop-blur-xl border border-slate-700/80 rounded-2xl p-3 shadow-2xl flex flex-col gap-2.5">
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => {
                  setSearchCategory('faculty');
                  setIsSearchOpen(true);
                  setIsMobileMenuOpen(false);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-800/80 text-xs font-bold text-emerald-300"
              >
                <User className="w-3.5 h-3.5" />
                <span>Faculty</span>
              </button>
              {/* <button
                onClick={() => {
                  setSearchCategory('lab');
                  setIsSearchOpen(true);
                  setIsMobileMenuOpen(false);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-800/80 text-xs font-bold text-indigo-300"
              >
                <Beaker className="w-3.5 h-3.5" />
                <span>Labs</span>
              </button>
              <button
                onClick={() => {
                  setSearchCategory('equipment');
                  setIsSearchOpen(true);
                  setIsMobileMenuOpen(false);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-800/80 text-xs font-bold text-amber-300"
              >
                <Cpu className="w-3.5 h-3.5" />
                <span>Equipment</span>
              </button> */}
              <button
                onClick={() => setShowLabels((prev) => !prev)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-800/80 text-xs font-bold text-slate-200"
              >
                {showLabels ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showLabels ? 'Hide Labels' : 'Show Labels'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Mobile-Only Reference Wireframe Bottom Dock (Premium Glass) */}
      <div className="flex md:hidden flex-col gap-1.5 absolute inset-x-0 bottom-0 z-40 bg-[#0b1324]/80 backdrop-blur-2xl border-t border-white/15 px-3 pt-2 pb-12 shadow-[0_-12px_40px_rgba(0,0,0,0.45)] pointer-events-auto">
        {isWalkMode ? (
          <div className="flex items-center justify-between gap-3">
            {/* Left: 1st POV & 3rd POV */}
            <div className="flex flex-1 flex-col gap-2">
              <button
                type="button"
                onClick={() => setWalkPov('1st')}
                className={`w-full rounded-2xl border px-4 py-2.5 text-sm font-bold shadow transition ${
                  walkPov === '1st'
                    ? 'border-teal-400 bg-teal-500/90 text-slate-950'
                    : 'border-white/15 bg-white/10 text-slate-100'
                }`}
              >
                1st POV
              </button>
              <button
                type="button"
                onClick={() => setWalkPov('3rd')}
                className={`w-full rounded-2xl border px-4 py-2.5 text-sm font-bold shadow transition ${
                  walkPov === '3rd'
                    ? 'border-teal-400 bg-teal-500/90 text-slate-950'
                    : 'border-white/15 bg-white/10 text-slate-100'
                }`}
              >
                3rd POV
              </button>
            </div>

            {/* Right: Arrow D-Pad */}
            <div className="grid grid-cols-3 gap-1 rounded-2xl border border-white/15 bg-white/10 p-1.5 backdrop-blur-xl select-none">
              <div />
              <button
                type="button"
                onPointerDown={() => map3DRef.current?.setWalkControl('front', true)}
                onPointerUp={() => map3DRef.current?.setWalkControl('front', false)}
                onPointerLeave={() => map3DRef.current?.setWalkControl('front', false)}
                onPointerCancel={() => map3DRef.current?.setWalkControl('front', false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white active:bg-teal-500 active:text-slate-950"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <div />
              <button
                type="button"
                onPointerDown={() => map3DRef.current?.setWalkControl('left', true)}
                onPointerUp={() => map3DRef.current?.setWalkControl('left', false)}
                onPointerLeave={() => map3DRef.current?.setWalkControl('left', false)}
                onPointerCancel={() => map3DRef.current?.setWalkControl('left', false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white active:bg-teal-500 active:text-slate-950"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onPointerDown={() => map3DRef.current?.setWalkControl('back', true)}
                onPointerUp={() => map3DRef.current?.setWalkControl('back', false)}
                onPointerLeave={() => map3DRef.current?.setWalkControl('back', false)}
                onPointerCancel={() => map3DRef.current?.setWalkControl('back', false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white active:bg-teal-500 active:text-slate-950"
              >
                <ArrowDown className="h-4 w-4" />
              </button>
              <button
                type="button"
                onPointerDown={() => map3DRef.current?.setWalkControl('right', true)}
                onPointerUp={() => map3DRef.current?.setWalkControl('right', false)}
                onPointerLeave={() => map3DRef.current?.setWalkControl('right', false)}
                onPointerCancel={() => map3DRef.current?.setWalkControl('right', false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white active:bg-teal-500 active:text-slate-950"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex flex-1 flex-col gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setSearchCategory('faculty');
                  setIsSearchOpen(true);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 backdrop-blur-xl px-3 py-2 text-xs font-bold text-slate-100 shadow-lg transition hover:border-emerald-400/60 active:scale-[0.99]"
              >
                <User className="h-3.5 w-3.5 text-emerald-400" />
                <span>Search Faculty</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSearchCategory('block');
                  setIsSearchOpen(true);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 backdrop-blur-xl px-3 py-2 text-xs font-bold text-slate-100 shadow-lg transition hover:border-amber-400/60 active:scale-[0.99]"
              >
                <Search className="h-3.5 w-3.5 text-amber-400" />
                <span>Search Block</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setViewMode(viewMode === '3D' ? '2D' : '3D')}
              className={`flex h-16 w-16 shrink-0 flex-col items-center justify-center gap-0.5 rounded-full border-2 backdrop-blur-xl text-xs font-bold shadow-2xl transition ${
                viewMode === '2D'
                  ? 'border-amber-400 bg-amber-500/90 text-slate-950'
                  : 'border-white/20 bg-white/10 text-white hover:border-amber-400/60'
              }`}
            >
              {viewMode === '2D' ? <MapIcon className="h-3.5 w-3.5" /> : <Box className="h-3.5 w-3.5 text-amber-400" />}
              <span>{viewMode === '2D' ? '2D' : '3D'}</span>
              <span className="text-[9px] font-medium opacity-80">{viewMode === '2D' ? 'Top-Down' : 'Free View'}</span>
            </button>
          </div>
        )}

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setIsTimePickerOpen(!isTimePickerOpen)}
            className={`flex items-center justify-center gap-1.5 rounded-2xl border backdrop-blur-xl py-2 text-xs font-bold shadow transition ${
              isTimePickerOpen
                ? 'border-amber-400 bg-amber-500/90 text-slate-950'
                : 'border-white/15 bg-white/10 text-slate-100'
            }`}
          >
            <Clock className={`h-3.5 w-3.5 ${isTimePickerOpen ? 'text-slate-950' : 'text-amber-400'}`} />
            <span>Timeline</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (viewMode === '2D') map2DRef.current?.recenter();
              else {
                setIsWalkMode(false);
                window.location.reload();
              }
            }}
            className="flex items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/10 backdrop-blur-xl py-2 text-xs font-bold text-slate-100 shadow transition hover:border-amber-400/60"
          >
            <Crosshair className="h-3.5 w-3.5 text-amber-400" />
            <span>Recenter</span>
          </button>
          <button
            type="button"
            onClick={() => setIsWalkMode(!isWalkMode)}
            className={`flex items-center justify-center gap-1.5 rounded-2xl border backdrop-blur-xl py-2 text-xs font-bold shadow transition ${
              isWalkMode
                ? 'border-teal-400 bg-teal-500/90 text-slate-950'
                : 'border-white/15 bg-white/10 text-slate-100'
            }`}
          >
            <Footprints className={`h-3.5 w-3.5 ${isWalkMode ? 'text-slate-950' : 'text-teal-400'}`} />
            <span>Walk</span>
          </button>
        </div>
      </div>

      {/* Bottom Center Floating Controls (Desktop) */}
      <div className="hidden md:flex absolute bottom-5 left-1/2 -translate-x-1/2 z-40 items-center gap-2 pointer-events-auto">
        {/* Time of Day Button */}
        <button
          onClick={() => setIsTimePickerOpen(!isTimePickerOpen)}
          className="flex items-center gap-2 bg-[#0b1324]/90 backdrop-blur-xl border border-slate-700/60 hover:border-slate-500 rounded-2xl px-3.5 py-2.5 text-xs font-bold text-white shadow-2xl transition-all cursor-pointer"
          title="Adjust time of day"
        >
          <Clock className="w-4 h-4 text-amber-400" />
          <span>{formatTime(simulatedTime)}</span>
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
        </button>

        {/* Walk Mode Toggle */}
        <button
          onClick={() => setIsWalkMode(!isWalkMode)}
          className={`flex items-center gap-1.5 text-xs font-bold px-3.5 py-2.5 rounded-2xl border transition-all shadow-2xl cursor-pointer ${
            isWalkMode
              ? 'bg-teal-500 text-slate-950 border-teal-400 shadow-teal-500/20'
              : 'bg-[#0b1324]/90 backdrop-blur-xl border-slate-700/60 text-slate-200 hover:bg-slate-800'
          }`}
          title="Toggle Walk mode (smooth glide to street level)"
        >
          <Footprints className="w-4 h-4" />
          <span>{isWalkMode ? 'Walking' : 'Walk'}</span>
        </button>

        {/* 1st / 3rd Person POV Toggle when in Walk Mode */}
        {isWalkMode && (
          <button
            onClick={() => setWalkPov(walkPov === '1st' ? '3rd' : '1st')}
            className="flex items-center gap-1.5 bg-[#0b1324]/90 backdrop-blur-xl border border-slate-700/60 hover:border-slate-500 rounded-2xl px-3 py-2.5 text-xs font-bold text-teal-400 shadow-2xl transition-all cursor-pointer"
            title="Toggle 1st Person / 3rd Person camera"
          >
            {walkPov === '1st' ? <Eye className="w-4 h-4" /> : <User className="w-4 h-4" />}
            <span>{walkPov} POV</span>
          </button>
        )}

        {/* My Live GPS Location Button (between Walk and Recenter) */}
        <button
          onClick={() => {
            if (currentUserLocation) {
              if (viewMode === '3D') map3DRef.current?.focusUserLocation();
              else map2DRef.current?.focusUserLocation();
            } else if (navigator.geolocation) {
              navigator.geolocation.getCurrentPosition(
                (pos) => {
                  const loc = {
                    lat: pos.coords.latitude,
                    lng: pos.coords.longitude,
                    accuracyMeters: pos.coords.accuracy,
                    heading: pos.coords.heading,
                    timestamp: pos.timestamp || Date.now(),
                  };
                  setCurrentUserLocation(loc);
                  setTimeout(() => {
                    if (viewMode === '3D') map3DRef.current?.focusUserLocation();
                    else map2DRef.current?.focusUserLocation();
                  }, 100);
                },
                () => alert('Please allow location access in your browser to show your live GPS position.')
              );
            }
          }}
          className={`p-2.5 rounded-2xl backdrop-blur-xl border transition-all shadow-2xl cursor-pointer ${
            currentUserLocation
              ? 'bg-sky-500 border-sky-400 text-slate-950'
              : 'bg-[#0b1324]/95 border-slate-700/60 hover:border-sky-400 text-white'
          }`}
          title="My Live GPS Location"
        >
          <Crosshair className="w-4 h-4" />
        </button>

        {/* Recenter Campus Origin Button */}
        <button
          onClick={() => {
            if (viewMode === '2D') {
              map2DRef.current?.recenter();
            } else {
              setIsWalkMode(false);
              window.location.reload();
            }
          }}
          className="p-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 transition-all shadow-2xl cursor-pointer"
          title="Recenter Campus"
        >
          <Navigation className="w-4 h-4" />
        </button>

        {/* 2D / 3D Mode Toggle Switch */}
        <button
          onClick={() => setViewMode(viewMode === '3D' ? '2D' : '3D')}
          className="flex items-center gap-1.5 bg-[#0b1324]/90 backdrop-blur-xl border border-slate-700/60 hover:border-slate-500 rounded-2xl px-3.5 py-2.5 text-xs font-bold text-white shadow-2xl transition-all cursor-pointer"
        >
          {viewMode === '3D' ? (
            <>
              <MapIcon className="w-4 h-4 text-sky-400" />
              <span>2D map</span>
            </>
          ) : (
            <>
              <Box className="w-4 h-4 text-amber-400" />
              <span>3D view</span>
            </>
          )}
        </button>
      </div>

      {/* On-Screen Walk D-Pad Controls (Desktop) */}
      {viewMode === '3D' && isWalkMode && (
        <div className="hidden md:grid absolute bottom-6 left-6 z-40 pointer-events-auto bg-[#0b1324]/90 backdrop-blur-xl border border-slate-700/70 rounded-3xl p-2.5 shadow-2xl grid-cols-3 gap-1.5 select-none">
          <div />
          <button
            onPointerDown={() => map3DRef.current?.setWalkControl('front', true)}
            onPointerUp={() => map3DRef.current?.setWalkControl('front', false)}
            onPointerLeave={() => map3DRef.current?.setWalkControl('front', false)}
            onPointerCancel={() => map3DRef.current?.setWalkControl('front', false)}
            className="w-11 h-11 rounded-2xl bg-slate-800/90 hover:bg-teal-500 hover:text-slate-950 active:scale-95 text-slate-100 flex flex-col items-center justify-center transition-all cursor-pointer"
            title="Move Forward along path (Up Arrow / W)"
          >
            <ArrowUp className="w-4 h-4" />
            <span className="text-[9px] font-bold leading-none mt-0.5">Front</span>
          </button>
          <div />

          <button
            onPointerDown={() => map3DRef.current?.setWalkControl('left', true)}
            onPointerUp={() => map3DRef.current?.setWalkControl('left', false)}
            onPointerLeave={() => map3DRef.current?.setWalkControl('left', false)}
            onPointerCancel={() => map3DRef.current?.setWalkControl('left', false)}
            className="w-11 h-11 rounded-2xl bg-slate-800/90 hover:bg-teal-500 hover:text-slate-950 active:scale-95 text-slate-100 flex flex-col items-center justify-center transition-all cursor-pointer"
            title="Turn Left (Left Arrow / A)"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="text-[9px] font-bold leading-none mt-0.5">Left</span>
          </button>

          <button
            onPointerDown={() => map3DRef.current?.setWalkControl('back', true)}
            onPointerUp={() => map3DRef.current?.setWalkControl('back', false)}
            onPointerLeave={() => map3DRef.current?.setWalkControl('back', false)}
            onPointerCancel={() => map3DRef.current?.setWalkControl('back', false)}
            className="w-11 h-11 rounded-2xl bg-slate-800/90 hover:bg-teal-500 hover:text-slate-950 active:scale-95 text-slate-100 flex flex-col items-center justify-center transition-all cursor-pointer"
            title="Move Back along path (Down Arrow / S)"
          >
            <ArrowDown className="w-4 h-4" />
            <span className="text-[9px] font-bold leading-none mt-0.5">Back</span>
          </button>

          <button
            onPointerDown={() => map3DRef.current?.setWalkControl('right', true)}
            onPointerUp={() => map3DRef.current?.setWalkControl('right', false)}
            onPointerLeave={() => map3DRef.current?.setWalkControl('right', false)}
            onPointerCancel={() => map3DRef.current?.setWalkControl('right', false)}
            className="w-11 h-11 rounded-2xl bg-slate-800/90 hover:bg-teal-500 hover:text-slate-950 active:scale-95 text-slate-100 flex flex-col items-center justify-center transition-all cursor-pointer"
            title="Turn Right (Right Arrow / D)"
          >
            <ArrowRight className="w-4 h-4" />
            <span className="text-[9px] font-bold leading-none mt-0.5">Right</span>
          </button>
        </div>
      )}

      {/* Pop-up Time Slider if open */}
      {isTimePickerOpen && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-50 w-80 sm:w-96 pointer-events-auto">
          <TimeControlBar
            solarInfo={solarInfo}
            simulatedTime={simulatedTime}
            isLiveTime={isLiveTime}
            onTimeChange={(t) => {
              setIsLiveTime(false);
              setSimulatedTime(t);
            }}
            onToggleLive={() => {
              setIsLiveTime(true);
              setSimulatedTime(new Date());
            }}
          />
        </div>
      )}

      {/* Navigation Turn-by-Turn Card */}
      {activeRoute && (
        <div className="absolute bottom-20 right-4 z-50 pointer-events-auto">
          <NavigationSheet
            route={activeRoute}
            destinationTitle={navigationTargetName}
            onCancel={() => setActiveRoute(null)}
          />
        </div>
      )}

      {/* Universal Search Modal (Faculty, Labs, Equipment — Classrooms Removed) */}
      <SearchModal
        isOpen={isSearchOpen}
        initialCategory={searchCategory}
        isBlocksLoading={isBlocksLoading}
        blocks={
          dbBlocks.length > 0
            ? dbBlocks
            : (buildingsData?.features || [])
                .filter((f: any) => f?.properties?.name)
                .map((f: any, idx: number) => {
                  const ring = f.geometry?.coordinates?.[0] || [];
                  const avgLng = ring.length ? ring.reduce((s: number, c: number[]) => s + c[0], 0) / ring.length : 80.508;
                  const avgLat = ring.length ? ring.reduce((s: number, c: number[]) => s + c[1], 0) / ring.length : 16.464;
                  return {
                    id: f.properties['@id'] || f.id || `blk_${idx}`,
                    name: String(f.properties.name).replace(/\s*\([^)]*\)/g, '').trim(),
                    lat: avgLat,
                    lng: avgLng,
                  };
                })
        }
        onSelectBlock={(b) => navigateToLocation(b.lat, b.lng, b.name)}
        onClose={() => setIsSearchOpen(false)}
        onSearch={(q, cat) => searchIndex.search(q, cat === 'block' ? 'all' : cat)}
        onNavigateTo={(item) => navigateToDestinationItem(item)}
        onAddLocation={(item) => {
          setPinnedCoords(null);
          setContributionTarget(item);
        }}
        onAddNewDestination={() => {
          setPinnedCoords(null);
          setContributionTarget({
            id: `new_${Date.now()}`,
            category: searchCategory === 'all' || searchCategory === 'block' ? 'faculty' : searchCategory,
            title: 'New Campus Destination',
            subtitle: '',
            block: 'Location unavailable',
            status: 'pending',
          });
        }}
      />

      {/* Interactive Map Pin Picker Banner */}
      {isPickingMapPin && contributionTarget && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-amber-500 text-slate-950 px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 font-extrabold text-xs">
          <MapPin className="w-4 h-4 animate-bounce" />
          <span>Click on the 2D map to pin {contributionTarget.title}</span>
          <button
            onClick={() => setIsPickingMapPin(false)}
            className="px-2.5 py-1 rounded-lg bg-slate-950 text-white text-[11px] cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Missing Location Contribution Modal */}
      <AddLocationModal
        target={contributionTarget}
        blocks={blockOptions}
        labs={labOptions}
        pinnedCoords={pinnedCoords}
        isPickingMapPin={isPickingMapPin}
        onStartMapPin={() => {
          setViewMode('2D');
          setIsPickingMapPin(true);
        }}
        onClose={() => {
          setContributionTarget(null);
          setIsPickingMapPin(false);
          setPinnedCoords(null);
        }}
        onSubmitted={() => {
          // Optimistic UI: update local state & close modal immediately before server responds
          setIndexVersion((v) => v + 1);
          setContributionTarget(null);
          CampusApiClient.fetchDestinations()
            .then((rows) => {
              searchIndex.loadBackendDestinations(rows);
              setIndexVersion((v) => v + 1);
            })
            .catch(() => {});
        }}
      />

      {/* Admin Verification Queue Modal */}
      <AdminReviewModal
        isOpen={isAdminReviewOpen}
        missingCount={missingCount}
        onClose={() => setIsAdminReviewOpen(false)}
        onReviewed={() => {
          CampusApiClient.fetchDestinations().then((rows) => {
            searchIndex.loadBackendDestinations(rows);
            setIndexVersion((v) => v + 1);
          });
        }}
      />
    </div>
  );
}

