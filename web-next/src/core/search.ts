import { LocationStatus } from '../types/campus';
import { BackendDestinationRecord } from './api';

export interface SearchResultItem {
  id: string;
  title: string;
  subtitle: string;
  category: 'faculty' | 'lab' | 'equipment';
  block: string;
  blockId?: string;
  floor?: number;
  cabinNumber?: string;
  parentLabId?: string;
  lat?: number;
  lng?: number;
  directionsNote?: string;
  photoKey?: string;
  status: LocationStatus;
  details?: any;
}

const RECENT_STORAGE_KEY = 'srmap_recent_destinations_v1';

// Seeded campus equipment catalog (can be enriched or verified via contributions)
const SEED_EQUIPMENT_CATALOG: Array<{
  id: string;
  name: string;
  equipmentType: string;
  department: string;
  parentLabId?: string;
}> = [
  /* Commented out per user request
  {
    id: 'eq_scanning_electron_microscope',
    name: 'Scanning Electron Microscope (SEM)',
    equipmentType: 'Materials Characterization',
    department: 'Physics & Materials Science',
  },
  {
    id: 'eq_3d_printer_ultimaker',
    name: 'Industrial 3D Printer Array',
    equipmentType: 'Rapid Prototyping',
    department: 'Mechanical Engineering / X-Lab',
  },
  {
    id: 'eq_gpu_ai_cluster',
    name: 'NVIDIA DGX AI Computing Node',
    equipmentType: 'High Performance Computing',
    department: 'Computer Science and Engineering',
  },
  {
    id: 'eq_oscilloscope_dso',
    name: 'High-Frequency Digital Storage Oscilloscope',
    equipmentType: 'Electronics Testing',
    department: 'Electronics and Communication Engineering',
  },
  {
    id: 'eq_universal_testing_machine',
    name: 'Universal Testing Machine (UTM)',
    equipmentType: 'Structural & Tensile Testing',
    department: 'Civil & Mechanical Engineering',
  },
  */
];

function slugifyId(prefix: string, raw: string): string {
  const clean = (raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  return `${prefix}_${clean || 'item'}`;
}

export class CampusSearchIndex {
  items: SearchResultItem[] = [];
  private cachedRooms: any = null;
  private cachedFaculty: any[] = [];
  private backendOverrides: Map<string, BackendDestinationRecord> = new Map();

  loadRooms(roomsGeoJSON: any) {
    this.cachedRooms = roomsGeoJSON;
    this.rebuildIndex();
  }

  loadFaculty(facultyList: any[]) {
    this.cachedFaculty = facultyList || [];
    this.rebuildIndex();
  }

  loadBackendDestinations(records: BackendDestinationRecord[]) {
    this.backendOverrides.clear();
    for (const rec of records || []) {
      this.backendOverrides.set(rec.id, rec);
    }
    this.rebuildIndex();
  }

  loadData(roomsGeoJSON: any, facultyList: any[], backendRecords: BackendDestinationRecord[] = []) {
    this.cachedRooms = roomsGeoJSON;
    this.cachedFaculty = facultyList || [];
    this.backendOverrides.clear();
    for (const rec of backendRecords) {
      this.backendOverrides.set(rec.id, rec);
    }
    this.rebuildIndex();
  }

  private applyOverride(item: SearchResultItem): SearchResultItem {
    const ov = this.backendOverrides.get(item.id);
    if (!ov) return item;

    return {
      ...item,
      block: ov.block_name || item.block,
      blockId: ov.block_id || item.blockId,
      floor: typeof ov.floor === 'number' ? ov.floor : item.floor,
      cabinNumber: ov.cabin_number || item.cabinNumber,
      parentLabId: ov.parent_lab_id || item.parentLabId,
      lat: typeof ov.lat === 'number' ? ov.lat : item.lat,
      lng: typeof ov.lng === 'number' ? ov.lng : item.lng,
      directionsNote: ov.directions_note || item.directionsNote,
      photoKey: ov.photo_key || item.photoKey,
      status: ov.status,
      subtitle:
        ov.status === 'verified'
          ? `${ov.block_name || item.block}${typeof ov.floor === 'number' ? ` • Floor ${ov.floor}` : ''}${ov.cabin_number ? ` • ${ov.cabin_number}` : ''}`
          : item.subtitle,
    };
  }

  private rebuildIndex() {
    const nextItems: SearchResultItem[] = [];
    const seenIds = new Set<string>();

    // 1. Ingest Laboratories ONLY (strictly filter out CLASSROOM entries)
    if (this.cachedRooms && this.cachedRooms.features) {
      for (const feat of this.cachedRooms.features) {
        const props = feat.properties || {};
        const roomType = String(props.roomType || props.type || '').toUpperCase();
        const roomNo = String(props.roomNo || props.room_number || '');
        const desc = String(props.description || '');

        // Remove classroom navigation from scope completely
        if (roomType === 'CLASSROOM') continue;
        const isLab =
          roomType === 'LAB' ||
          roomNo.toLowerCase().includes('lab') ||
          desc.toLowerCase().includes('lab');
        if (!isLab) continue;

        const coords = feat.geometry?.coordinates;
        const lng = Array.isArray(coords) ? coords[0] : undefined;
        const lat = Array.isArray(coords) ? coords[1] : undefined;
        const rawId = props.roomId || props.room_id || roomNo || `lab_${nextItems.length}`;
        const stableId = rawId.startsWith('lab_') ? rawId : `lab_${rawId}`;
        const block = props.blockName || props.block || props.building || 'Academic Block';
        const floor = typeof props.floor === 'number' ? props.floor : parseInt(props.floor || '0', 10);

        const baseItem: SearchResultItem = {
          id: stableId,
          title: roomNo.replace(/_/g, ' ') || 'Research Laboratory',
          subtitle: `${block} • Floor ${floor}${desc ? ` • ${desc}` : ''}`,
          category: 'lab',
          block,
          blockId: props.blockId,
          floor,
          lat,
          lng,
          status: typeof lat === 'number' && typeof lng === 'number' ? 'verified' : 'missing',
          details: props,
        };

        const merged = this.applyOverride(baseItem);
        nextItems.push(merged);
        seenIds.add(merged.id);
      }
    }

    // 2. Ingest Faculty Members (default to 'missing' unless verified location exists)
    if (Array.isArray(this.cachedFaculty)) {
      for (const f of this.cachedFaculty) {
        const name = f.name || 'Faculty Member';
        const designation = f.designation || 'Faculty';
        const dept = f.department || 'SRM AP';
        const stableId = slugifyId('fac', f.email || name);

        const hasCoords = typeof f.lat === 'number' && typeof f.lng === 'number';
        const baseItem: SearchResultItem = {
          id: stableId,
          title: name,
          subtitle: `${designation} • ${dept}`,
          category: 'faculty',
          block: f.block || 'Location unavailable',
          floor: typeof f.floor === 'number' ? f.floor : undefined,
          cabinNumber: f.cabin || f.room || undefined,
          lat: hasCoords ? f.lat : undefined,
          lng: hasCoords ? f.lng : undefined,
          status: hasCoords ? 'verified' : 'missing',
          details: f,
        };

        const merged = this.applyOverride(baseItem);
        nextItems.push(merged);
        seenIds.add(merged.id);
      }
    }

    // 3. Ingest Equipment Catalog
    for (const eq of SEED_EQUIPMENT_CATALOG) {
      const baseItem: SearchResultItem = {
        id: eq.id,
        title: eq.name,
        subtitle: `${eq.equipmentType} • ${eq.department}`,
        category: 'equipment',
        block: 'Location unavailable',
        parentLabId: eq.parentLabId,
        status: 'missing',
        details: eq,
      };
      const merged = this.applyOverride(baseItem);
      nextItems.push(merged);
      seenIds.add(merged.id);
    }

    // 4. Add any newly contributed destinations from Neon that aren't in static JSON
    for (const rec of this.backendOverrides.values()) {
      if (seenIds.has(rec.id)) continue;
      nextItems.push({
        id: rec.id,
        title: rec.name,
        subtitle:
          rec.status === 'verified'
            ? `${rec.block_name || 'Campus'}${typeof rec.floor === 'number' ? ` • Floor ${rec.floor}` : ''}${rec.cabin_number ? ` • ${rec.cabin_number}` : ''}`
            : `${rec.department || rec.type.toUpperCase()}`,
        category: rec.type,
        block: rec.block_name || 'Location unavailable',
        blockId: rec.block_id || undefined,
        floor: typeof rec.floor === 'number' ? rec.floor : undefined,
        cabinNumber: rec.cabin_number || undefined,
        parentLabId: rec.parent_lab_id || undefined,
        lat: typeof rec.lat === 'number' ? rec.lat : undefined,
        lng: typeof rec.lng === 'number' ? rec.lng : undefined,
        directionsNote: rec.directions_note || undefined,
        photoKey: rec.photo_key || undefined,
        status: rec.status,
      });
    }

    this.items = nextItems;
  }

  getById(id: string): SearchResultItem | undefined {
    return this.items.find((i) => i.id === id);
  }

  search(
    query: string,
    categoryFilter: 'all' | 'faculty' | 'lab' | 'equipment' = 'all'
  ): SearchResultItem[] {
    const q = query.trim().toLowerCase();

    return this.items
      .filter((item) => {
        if (categoryFilter !== 'all' && item.category !== categoryFilter) {
          return false;
        }
        if (!q) return true;

        return (
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.block.toLowerCase().includes(q) ||
          (item.cabinNumber && item.cabinNumber.toLowerCase().includes(q)) ||
          item.id.toLowerCase().includes(q)
        );
      })
      .slice(0, 40);
  }

  static getRecentDestinations(): SearchResultItem[] {
    try {
      const raw = localStorage.getItem(RECENT_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  static recordRecentDestination(item: SearchResultItem) {
    try {
      const existing = this.getRecentDestinations().filter((i) => i.id !== item.id);
      const updated = [item, ...existing].slice(0, 6);
      localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota errors
    }
  }
}
