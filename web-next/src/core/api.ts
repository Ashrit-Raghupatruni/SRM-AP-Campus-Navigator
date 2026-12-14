import { createRealtimeClient } from '@neon/realtime/client';
import { IDBCacheStorage } from './cache/idbStorage';
import { LocationContribution, LocationStatus } from '../types/campus';

export interface BackendDestinationRecord {
  id: string;
  type: 'faculty' | 'lab' | 'equipment';
  name: string;
  department?: string | null;
  designation?: string | null;
  parent_lab_id?: string | null;
  equipment_type?: string | null;
  block_id?: string | null;
  block_name?: string | null;
  floor?: number | null;
  cabin_number?: string | null;
  lat?: number | null;
  lng?: number | null;
  directions_note?: string | null;
  photo_key?: string | null;
  status: LocationStatus;
  verified_by?: string | null;
  updated_at?: string;
}

const IDB_DESTINATIONS_KEY = 'srmap_verified_destinations_v1';

export class CampusApiClient {
  static async getCachedDestinations(): Promise<BackendDestinationRecord[]> {
    const cached = await IDBCacheStorage.get<BackendDestinationRecord[]>(IDB_DESTINATIONS_KEY);
    return Array.isArray(cached) ? cached : [];
  }

  static async fetchDestinations(): Promise<BackendDestinationRecord[]> {
    try {
      const res = await fetch('/api/destinations');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const rows: BackendDestinationRecord[] = data.destinations || [];
      await IDBCacheStorage.set(IDB_DESTINATIONS_KEY, rows);
      return rows;
    } catch (err) {
      console.warn('[API] Falling back to IndexedDB cached destinations:', err);
      return this.getCachedDestinations();
    }
  }

  static async submitContribution(payload: {
    destinationId: string;
    destinationType: 'faculty' | 'lab' | 'equipment';
    destinationName: string;
    department?: string;
    designation?: string;
    submittedBy?: string;
    proposedLocation: {
      blockId?: string;
      blockName: string;
      floor: number;
      cabinNumber?: string;
      parentLabId?: string;
      position?: { lat: number; lng: number };
      directionsNote?: string;
    };
    photoKey?: string;
    source: string;
  }): Promise<{ contribution: LocationContribution; txid?: string }> {
    const res = await fetch('/api/contributions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Failed to submit contribution');
    }
    return data;
  }

  static async uploadPhoto(file: File): Promise<{ key: string; url: string }> {
    const dataBase64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });

    const res = await fetch('/api/uploads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename: file.name,
        contentType: file.type || 'image/jpeg',
        dataBase64,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Failed to upload photo');
    }
    return { key: data.key, url: data.url };
  }

  static async getPhotoReadUrl(key: string): Promise<string | null> {
    try {
      const res = await fetch(`/api/uploads/url?key=${encodeURIComponent(key)}`);
      if (!res.ok) return null;
      const data = await res.json();
      return data.url || null;
    } catch {
      return null;
    }
  }

  static async fetchAdminContributions(status?: string): Promise<any[]> {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    const res = await fetch(`/api/admin/contributions${qs}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to load contributions');
    return data.contributions || [];
  }

  static async reviewContribution(
    id: string,
    action: 'approve' | 'reject',
    reviewedBy = 'campus_admin',
    reviewNote?: string
  ): Promise<{ contribution: any; txid?: string }> {
    const res = await fetch(`/api/admin/contributions/${encodeURIComponent(id)}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, reviewedBy, reviewNote }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Review failed');
    return data;
  }

  /**
   * Subscribe to Neon Realtime live SQL updates for campus_destinations.
   * Returns an unsubscribe function.
   */
  static async subscribeDestinations(
    onUpdate: (rows: BackendDestinationRecord[]) => void
  ): Promise<() => void> {
    try {
      const cfgRes = await fetch('/api/realtime/config');
      if (!cfgRes.ok) return () => {};
      const cfg = await cfgRes.json();
      if (!cfg.enabled || !cfg.url) return () => {};

      const sealRes = await fetch('/api/realtime/seal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel: 'destinations' }),
      });
      if (!sealRes.ok) return () => {};
      const sealedQuery = await sealRes.json();

      const client = createRealtimeClient({ url: cfg.url });
      const sub = client.subscribe(sealedQuery);
      const stopListening = sub.onChange((snapshot: any) => {
        if (snapshot && Array.isArray(snapshot.rows)) {
          IDBCacheStorage.set(IDB_DESTINATIONS_KEY, snapshot.rows);
          onUpdate(snapshot.rows);
        }
      });

      return () => {
        try {
          stopListening();
          sub.unsubscribe();
        } catch {
          // Ignore cleanup errors
        }
      };
    } catch (err) {
      console.warn('[Realtime] Subscription unavailable, using standard fetch:', err);
      return () => {};
    }
  }
}
