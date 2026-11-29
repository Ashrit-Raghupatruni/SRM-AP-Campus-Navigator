import './env';
import { createRealtime, rawSql } from '@neon/realtime/server';

const realtimeSecret = process.env.NEON_REALTIME_SECRET;

export const realtime = realtimeSecret
  ? createRealtime({
      secret: realtimeSecret,
      db: 'neondb',
    })
  : null;

export interface DestinationRow {
  id: string;
  type: 'faculty' | 'lab' | 'equipment';
  name: string;
  department: string | null;
  designation: string | null;
  parent_lab_id: string | null;
  equipment_type: string | null;
  block_id: string | null;
  block_name: string | null;
  floor: number | null;
  cabin_number: string | null;
  lat: number | null;
  lng: number | null;
  directions_note: string | null;
  photo_key: string | null;
  status: 'missing' | 'pending' | 'verified';
  updated_at: string;
}

export interface ContributionRow {
  id: string;
  destination_id: string;
  destination_type: 'faculty' | 'lab' | 'equipment';
  destination_name: string;
  submitted_by: string;
  proposed_location: Record<string, unknown>;
  photo_key: string | null;
  source: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
}

export const liveDestinationsQuery = () =>
  rawSql<DestinationRow>(
    `SELECT id, type, name, department, designation, parent_lab_id, equipment_type,
            block_id, block_name, floor, cabin_number, lat, lng, directions_note,
            photo_key, status, updated_at::text
     FROM campus_destinations
     ORDER BY updated_at DESC`
  );

export const livePendingContributionsQuery = () =>
  rawSql<ContributionRow>(
    `SELECT id, destination_id, destination_type, destination_name, submitted_by,
            proposed_location, photo_key, source, status, created_at::text
     FROM location_contributions
     WHERE status = 'pending'
     ORDER BY created_at DESC`
  );
