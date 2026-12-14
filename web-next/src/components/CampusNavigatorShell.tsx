'use client';

import React, { useEffect, useState, useRef } from 'react';
import dynamic from 'next/dynamic';
import { Search, Navigation, Compass, Sun, Moon, ChevronDown, MapPin, Footprints } from 'lucide-react';
import { getSolarTimes } from '../core/solar';
import type { SolarInfo } from '../types/campus';

interface CampusPlace {
  id: string;
  name: string;
  shortName?: string;
  category?: string;
  lat: number;
  lng: number;
}

const CampusMap3D = dynamic(
  () => import('./map3d/CampusMap3D').then((m) => m.CampusMap3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-slate-950 text-slate-300">
        Loading 3D Campus...
      </div>
    ),
  }
) as React.ComponentType<any>;

const CATEGORIES = ['All', 'Academic', 'Hostels', 'Food', 'Sports', 'Health'] as const;

export default function CampusNavigatorShell() {
  const mapRef = useRef<any>(null);
  const [buildings, setBuildings] = useState<CampusPlace[]>([]);
  const [selectedBuilding, setSelectedBuilding] = useState<CampusPlace | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [mobileCatOpen, setMobileCatOpen] = useState(false);
  const [solarInfo, setSolarInfo] = useState<SolarInfo>(() =>
    getSolarTimes(new Date(2026, 0, 1, 12, 0, 0))
  );
  const [walkMode, setWalkMode] = useState(false);

  useEffect(() => {
    setSolarInfo(getSolarTimes(new Date()));
    fetch('/data/campus_all.geojson')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.features)) {
          const parsed: CampusPlace[] = data.features
            .filter((f: any) => f?.properties?.name)
            .map((f: any, idx: number) => ({
              id: f.properties['@id'] || f.id || `bldg_${idx}`,
              name: f.properties.name,
              shortName: f.properties.short_name || f.properties.name,
              category: f.properties.category || f.properties.building || 'Academic',
              lat: f.geometry?.coordinates?.[0]?.[0]?.[1] ?? 16.464,
              lng: f.geometry?.coordinates?.[0]?.[0]?.[0] ?? 80.508,
            }));
          setBuildings(parsed);
        }
      })
      .catch(() => {});
  }, []);

  const filteredBuildings = buildings.filter((b) => {
    const matchesQuery =
      !searchQuery.trim() ||
      b.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (b.shortName && b.shortName.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesCat =
      activeCategory === 'All' ||
      (b.category && b.category.toLowerCase() === activeCategory.toLowerCase());
    return matchesQuery && matchesCat;
  });

  const toggleDayNight = () => {
    setSolarInfo((prev) => ({
      ...prev,
      isNight: !prev.isNight,
    }));
  };

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-slate-950 text-slate-100 select-none">
      {/* Full-viewport 3D Map with touch-action: none for mobile pinch/pan */}
      <div className="absolute inset-0 touch-none">
        <CampusMap3D
          ref={mapRef}
          buildings={buildings}
          solarInfo={solarInfo}
          selectedBuilding={selectedBuilding}
          onSelectBuilding={(b: CampusPlace | null) => setSelectedBuilding(b)}
          walkMode={walkMode}
        />
      </div>

      {/* Top Responsive Search & Category Bar */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col gap-2 p-3 md:flex-row md:items-center md:justify-between md:p-4">
        <div className="pointer-events-auto flex w-full items-center gap-2 rounded-2xl border border-white/15 bg-slate-900/80 px-3 py-2 shadow-xl backdrop-blur-md md:max-w-md">
          <Search className="h-4 w-4 shrink-0 text-amber-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search blocks, hostels, food court..."
            className="w-full bg-transparent text-sm text-white placeholder-slate-400 outline-none"
          />
          {/* Mobile Category Dropdown */}
          <button
            type="button"
            onClick={() => setMobileCatOpen((v) => !v)}
            className="flex items-center gap-1 rounded-xl bg-white/10 px-2.5 py-1 text-xs font-medium text-slate-200 md:hidden"
          >
            {activeCategory}
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Desktop Category Pills */}
        <div className="pointer-events-auto hidden flex-wrap items-center gap-1.5 md:flex">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                activeCategory === cat
                  ? 'bg-amber-500 text-slate-950 shadow-md'
                  : 'border border-white/15 bg-slate-900/75 text-slate-200 backdrop-blur-md hover:bg-slate-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileCatOpen && (
          <div className="pointer-events-auto flex flex-wrap gap-1.5 rounded-2xl border border-white/15 bg-slate-900/90 p-2.5 shadow-xl backdrop-blur-md md:hidden">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setActiveCategory(cat);
                  setMobileCatOpen(false);
                }}
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  activeCategory === cat
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-white/10 text-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Search Results Dropdown */}
      {searchQuery.trim().length > 0 && (
        <div className="pointer-events-auto absolute left-3 right-3 top-16 z-30 max-h-64 overflow-y-auto rounded-2xl border border-white/15 bg-slate-900/95 p-2 shadow-2xl backdrop-blur-md md:left-4 md:right-auto md:top-20 md:w-96">
          {filteredBuildings.length === 0 ? (
            <div className="p-3 text-center text-xs text-slate-400">No matching locations</div>
          ) : (
            filteredBuildings.slice(0, 12).map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  setSelectedBuilding(b);
                  setSearchQuery('');
                  mapRef.current?.focusBuilding?.(b.id);
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm hover:bg-white/10"
              >
                <MapPin className="h-4 w-4 shrink-0 text-amber-400" />
                <div>
                  <div className="font-medium text-white">{b.name}</div>
                  {b.category && <div className="text-xs text-slate-400">{b.category}</div>}
                </div>
              </button>
            ))
          )}
        </div>
      )}

      {/* Selected Building Bottom Sheet (Mobile) / Side Card (Desktop) */}
      {selectedBuilding && (
        <aside className="pointer-events-auto absolute inset-x-3 bottom-20 z-20 rounded-2xl border border-white/15 bg-slate-900/90 p-4 shadow-2xl backdrop-blur-md md:inset-x-auto md:bottom-6 md:left-4 md:w-80">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-white">{selectedBuilding.name}</h2>
              {selectedBuilding.category && (
                <p className="text-xs text-amber-400">{selectedBuilding.category}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSelectedBuilding(null)}
              className="rounded-lg bg-white/10 px-2 py-1 text-xs text-slate-300 hover:bg-white/20"
            >
              Close
            </button>
          </div>
        </aside>
      )}

      {/* Bottom-Right Floating Controls */}
      <div className="pointer-events-auto absolute bottom-4 right-3 z-20 flex items-center gap-2 md:bottom-6 md:right-6">
        <button
          type="button"
          onClick={() => setWalkMode((w) => !w)}
          className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold shadow-lg backdrop-blur-md transition ${
            walkMode
              ? 'bg-emerald-500 text-slate-950'
              : 'border border-white/15 bg-slate-900/80 text-white hover:bg-slate-800'
          }`}
        >
          <Footprints className="h-4 w-4" />
          <span className="hidden sm:inline">Walk</span>
        </button>

        <button
          type="button"
          onClick={() => mapRef.current?.recenter?.()}
          title="Recenter Campus"
          className="flex items-center gap-1.5 rounded-full border border-white/15 bg-slate-900/80 px-3.5 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur-md hover:bg-slate-800"
        >
          <Compass className="h-4 w-4 text-amber-400" />
          <span className="hidden sm:inline">Recenter</span>
        </button>

        <button
          type="button"
          onClick={toggleDayNight}
          title="Toggle Day/Night"
          className="flex items-center justify-center rounded-full border border-white/15 bg-slate-900/80 p-2 text-white shadow-lg backdrop-blur-md hover:bg-slate-800"
        >
          {solarInfo.isNight ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4 text-sky-300" />
          )}
        </button>
      </div>
    </div>
  );
}
