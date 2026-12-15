'use client';

import React, { useEffect, useState, useRef } from 'react';
import dynamic from 'next/dynamic';
import { Search, Compass, Clock, Footprints, X, MapPin, User } from 'lucide-react';
import { getSolarTimes } from '../core/solar';
import type { SolarInfo } from '../types/campus';

interface CampusPlace {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

interface FacultyPlace {
  id: string;
  name: string;
  department?: string | null;
  block_name?: string | null;
  floor?: number | null;
  cabin_number?: string | null;
  lat?: number | null;
  lng?: number | null;
  directions_note?: string | null;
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

function stripFloorTag(name: string): string {
  return name.replace(/\s*\(?\d+\s*[fF]\)?/g, '').trim();
}

export default function CampusNavigatorShell() {
  const mapRef = useRef<any>(null);
  const [buildings, setBuildings] = useState<CampusPlace[]>([]);
  const [faculty, setFaculty] = useState<FacultyPlace[]>([]);
  const [paths, setPaths] = useState<any[]>([]);
  const [selectedTitle, setSelectedTitle] = useState<string | null>(null);
  const [selectedSubtitle, setSelectedSubtitle] = useState<string | null>(null);

  const [searchMode, setSearchMode] = useState<'faculty' | 'block' | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [is2DMode, setIs2DMode] = useState(false);
  const [walkMode, setWalkMode] = useState(false);
  const [showTimeline, setShowTimeline] = useState(false);
  const [hourOfDay, setHourOfDay] = useState(12);
  const [solarInfo, setSolarInfo] = useState<SolarInfo>(() =>
    getSolarTimes(new Date(2026, 0, 1, 12, 0, 0))
  );

  useEffect(() => {
    const now = new Date();
    setHourOfDay(now.getHours() + now.getMinutes() / 60);
    setSolarInfo(getSolarTimes(now));

    fetch('/data/campus_all.geojson')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.features)) {
          const parsed: CampusPlace[] = data.features
            .filter((f: any) => f?.properties?.name)
            .map((f: any, idx: number) => ({
              id: f.properties['@id'] || f.id || `bldg_${idx}`,
              name: stripFloorTag(f.properties.name),
              lat: f.geometry?.coordinates?.[0]?.[0]?.[1] ?? 16.464,
              lng: f.geometry?.coordinates?.[0]?.[0]?.[0] ?? 80.508,
            }));
          setBuildings(parsed);
        }
      })
      .catch(() => {});

    fetch('/data/paths.geojson')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.features)) setPaths(data.features);
      })
      .catch(() => {});

    fetch('/api/destinations')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.destinations)) {
          setFaculty(data.destinations.filter((d: FacultyPlace) => d.name && d.name.trim().length > 0));
        }
      })
      .catch(() => {});
  }, []);

  const handleTimelineChange = (val: number) => {
    setHourOfDay(val);
    const d = new Date();
    d.setHours(Math.floor(val), Math.round((val % 1) * 60), 0, 0);
    setSolarInfo(getSolarTimes(d));
  };

  const filteredBlocks = buildings.filter((b) =>
    !searchQuery.trim() || b.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredFaculty = faculty.filter((f) => {
    const q = searchQuery.toLowerCase();
    return (
      !q ||
      f.name.toLowerCase().includes(q) ||
      (f.cabin_number && f.cabin_number.toLowerCase().includes(q)) ||
      (f.block_name && f.block_name.toLowerCase().includes(q))
    );
  });

  return (
    <div className="flex h-dvh w-screen flex-col overflow-hidden bg-slate-950 text-slate-100 select-none">
      {/* Top Map Viewport (touch-action: none so mobile pinch/pan only affects map) */}
      <div className="relative flex-1 min-h-0 touch-none">
        <CampusMap3D
          ref={mapRef}
          buildings={buildings}
          paths={paths}
          solarInfo={solarInfo}
          is2DMode={is2DMode}
          isWalkMode={walkMode}
          onSelectBuilding={(b: CampusPlace | null) => {
            if (b) {
              setSelectedTitle(stripFloorTag(b.name));
              setSelectedSubtitle(null);
            } else {
              setSelectedTitle(null);
            }
          }}
        />

        {/* Selected Destination Pill */}
        {selectedTitle && (
          <div className="pointer-events-auto absolute left-3 right-3 top-3 z-20 flex items-center justify-between rounded-2xl border border-white/15 bg-slate-900/90 px-4 py-2.5 shadow-xl backdrop-blur-md md:left-4 md:right-auto md:w-80">
            <div>
              <div className="text-sm font-semibold text-white">{selectedTitle}</div>
              {selectedSubtitle && <div className="text-xs text-amber-400">{selectedSubtitle}</div>}
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedTitle(null);
                setSelectedSubtitle(null);
              }}
              className="rounded-lg bg-white/10 p-1.5 text-slate-300 hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Walk Mode On-Screen D-Pad */}
        {walkMode && (
          <div className="pointer-events-auto absolute bottom-3 left-3 z-20 grid grid-cols-3 gap-1.5 rounded-2xl border border-white/15 bg-slate-900/85 p-2 shadow-xl backdrop-blur-md">
            <div />
            <button
              type="button"
              onPointerDown={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }))}
              onPointerUp={() => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowUp' }))}
              onPointerLeave={() => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowUp' }))}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-sm font-bold text-white active:bg-amber-500 active:text-slate-950"
            >
              ▲
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))}
              onPointerUp={() => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowLeft' }))}
              onPointerLeave={() => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowLeft' }))}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-sm font-bold text-white active:bg-amber-500 active:text-slate-950"
            >
              ◀
            </button>
            <button
              type="button"
              onPointerDown={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }))}
              onPointerUp={() => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowDown' }))}
              onPointerLeave={() => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowDown' }))}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-sm font-bold text-white active:bg-amber-500 active:text-slate-950"
            >
              ▼
            </button>
            <button
              type="button"
              onPointerDown={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))}
              onPointerUp={() => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight' }))}
              onPointerLeave={() => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight' }))}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-sm font-bold text-white active:bg-amber-500 active:text-slate-950"
            >
              ▶
            </button>
          </div>
        )}

        {/* Timeline Slider Popover */}
        {showTimeline && (
          <div className="pointer-events-auto absolute bottom-3 left-3 right-3 z-20 rounded-2xl border border-white/15 bg-slate-900/90 p-3 shadow-xl backdrop-blur-md md:left-auto md:right-4 md:w-72">
            <div className="mb-1 flex items-center justify-between text-xs text-slate-300">
              <span>Campus Timeline</span>
              <span className="font-semibold text-amber-400">
                {`${Math.floor(hourOfDay).toString().padStart(2, '0')}:${Math.round((hourOfDay % 1) * 60)
                  .toString()
                  .padStart(2, '0')}`}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={23.75}
              step={0.25}
              value={hourOfDay}
              onChange={(e) => handleTimelineChange(parseFloat(e.target.value))}
              className="w-full accent-amber-500"
            />
          </div>
        )}
      </div>

      {/* Reference Wireframe Control Dock (Bottom) */}
      <div className="border-t border-white/10 bg-slate-900 px-4 py-3">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-4">
          {/* Left: Stacked Search Faculty & Search Block */}
          <div className="flex flex-1 flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                setSearchMode('faculty');
                setSearchQuery('');
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-900/90 px-4 py-2.5 text-sm font-semibold text-white shadow hover:bg-sky-800 active:scale-[0.99]"
            >
              <User className="h-4 w-4 text-sky-300" />
              Search Faculty
            </button>
            <button
              type="button"
              onClick={() => {
                setSearchMode('block');
                setSearchQuery('');
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-900/90 px-4 py-2.5 text-sm font-semibold text-white shadow hover:bg-sky-800 active:scale-[0.99]"
            >
              <Search className="h-4 w-4 text-sky-300" />
              Search Block
            </button>
          </div>

          {/* Right: Circular 3D / 2D Toggle */}
          <button
            type="button"
            onClick={() => setIs2DMode((v) => !v)}
            className={`flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-full border-2 text-sm font-bold shadow-lg transition ${
              is2DMode
                ? 'border-amber-400 bg-amber-500 text-slate-950'
                : 'border-sky-400/50 bg-sky-900 text-white hover:bg-sky-800'
            }`}
          >
            <span>{is2DMode ? '2D' : '3D'}</span>
            <span className="text-[10px] font-medium opacity-80">{is2DMode ? 'Top-Down' : 'Free View'}</span>
          </button>
        </div>

        {/* Bottom Navigation Bar: Timeline, Recenter, Walk */}
        <div className="mx-auto mt-3 grid max-w-2xl grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setShowTimeline((v) => !v)}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
              showTimeline ? 'bg-amber-500 text-slate-950' : 'bg-sky-950 text-slate-200 hover:bg-sky-900'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            Timeline
          </button>

          <button
            type="button"
            onClick={() => mapRef.current?.recenter?.()}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-sky-950 py-2 text-xs font-semibold text-slate-200 hover:bg-sky-900"
          >
            <Compass className="h-3.5 w-3.5 text-amber-400" />
            Recenter
          </button>

          <button
            type="button"
            onClick={() => setWalkMode((v) => !v)}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
              walkMode ? 'bg-emerald-500 text-slate-950' : 'bg-sky-950 text-slate-200 hover:bg-sky-900'
            }`}
          >
            <Footprints className="h-3.5 w-3.5" />
            Walk
          </button>
        </div>
      </div>

      {/* Search Modal (Faculty or Block) */}
      {searchMode && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm md:items-center">
          <div className="flex max-h-[80dvh] w-full flex-col rounded-t-3xl border border-white/15 bg-slate-900 p-4 shadow-2xl md:max-w-lg md:rounded-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold text-white">
                {searchMode === 'faculty' ? 'Search Faculty' : 'Search Block'}
              </h2>
              <button
                type="button"
                onClick={() => setSearchMode(null)}
                className="rounded-lg bg-white/10 p-1.5 text-slate-300 hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-3 flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950 px-3 py-2">
              <Search className="h-4 w-4 text-amber-400" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  searchMode === 'faculty'
                    ? 'Type faculty name, cabin, or block...'
                    : 'Type block name...'
                }
                className="w-full bg-transparent text-sm text-white placeholder-slate-400 outline-none"
              />
            </div>

            <div className="flex-1 space-y-1.5 overflow-y-auto">
              {searchMode === 'block' ? (
                filteredBlocks.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400">No matching blocks</div>
                ) : (
                  filteredBlocks.slice(0, 30).map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        setSelectedTitle(b.name);
                        setSelectedSubtitle(null);
                        setSearchMode(null);
                        mapRef.current?.focusBuilding?.(b.id);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-white/10"
                    >
                      <MapPin className="h-4 w-4 shrink-0 text-amber-400" />
                      <span className="font-medium text-white">{b.name}</span>
                    </button>
                  ))
                )
              ) : filteredFaculty.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">No matching faculty</div>
              ) : (
                filteredFaculty.slice(0, 30).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setSelectedTitle(f.name);
                      setSelectedSubtitle(
                        [f.block_name, f.cabin_number].filter(Boolean).join(' • ') || null
                      );
                      setSearchMode(null);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-white/10"
                  >
                    <User className="h-4 w-4 shrink-0 text-sky-400" />
                    <div>
                      <div className="font-medium text-white">{f.name}</div>
                      <div className="text-xs text-slate-400">
                        {[f.block_name, f.cabin_number].filter(Boolean).join(' • ')}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
