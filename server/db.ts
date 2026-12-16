import './env';
import { neon } from '@neondatabase/serverless';

const pooledUrl = process.env.DATABASE_URL;
const directUrl = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

if (!pooledUrl) {
  throw new Error('DATABASE_URL is missing. Run `neon deploy` or set it in .env.local.');
}

// @neondatabase/serverless uses HTTPS (port 443), avoiding port 5432 firewall/ECONNRESET issues
export const sql = neon(pooledUrl);
const migrationSql = neon(directUrl!);

export async function dbQuery<T = any>(
  text: string,
  params: any[] = []
): Promise<{ rows: T[]; rowCount: number }> {
  const result = await sql.query(text, params);
  const rows = (Array.isArray(result) ? result : (result as any)?.rows ?? []) as T[];
  return { rows, rowCount: rows.length };
}

export async function runMigrations(): Promise<void> {
  const statements = [
    `CREATE TABLE IF NOT EXISTS campus_destinations (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL CHECK (type IN ('faculty', 'lab', 'equipment')),
      name TEXT NOT NULL,
      department TEXT,
      designation TEXT,
      parent_lab_id TEXT,
      equipment_type TEXT,
      block_id TEXT,
      block_name TEXT,
      floor INTEGER,
      cabin_number TEXT,
      lat DOUBLE PRECISION,
      lng DOUBLE PRECISION,
      directions_note TEXT,
      photo_key TEXT,
      status TEXT NOT NULL DEFAULT 'missing' CHECK (status IN ('missing', 'pending', 'verified')),
      verified_by TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS location_contributions (
      id TEXT PRIMARY KEY,
      destination_id TEXT NOT NULL,
      destination_type TEXT NOT NULL CHECK (destination_type IN ('faculty', 'lab', 'equipment')),
      destination_name TEXT NOT NULL,
      submitted_by TEXT NOT NULL,
      proposed_location JSONB NOT NULL,
      photo_key TEXT,
      source TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
      reviewed_by TEXT,
      review_note TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      reviewed_at TIMESTAMPTZ
    )`,
    `CREATE TABLE IF NOT EXISTS location_revisions (
      id TEXT PRIMARY KEY,
      destination_id TEXT NOT NULL,
      contribution_id TEXT,
      previous_location JSONB,
      new_location JSONB NOT NULL,
      approved_by TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
    `CREATE INDEX IF NOT EXISTS idx_campus_destinations_type_status
      ON campus_destinations (type, status)`,
    `CREATE INDEX IF NOT EXISTS idx_campus_destinations_sort
      ON campus_destinations (block_name, floor, cabin_number)`,
    `CREATE INDEX IF NOT EXISTS idx_campus_destinations_name_lower
      ON campus_destinations (LOWER(name))`,
    `CREATE INDEX IF NOT EXISTS idx_campus_destinations_cabin
      ON campus_destinations (cabin_number)`,
    `CREATE INDEX IF NOT EXISTS idx_location_contributions_status
      ON location_contributions (status, created_at DESC)`,
    `CREATE TABLE IF NOT EXISTS campus_blocks (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT,
      lat DOUBLE PRECISION NOT NULL,
      lng DOUBLE PRECISION NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
    `CREATE INDEX IF NOT EXISTS idx_campus_blocks_name_lower
      ON campus_blocks (LOWER(name))`,
  ];

  for (const stmt of statements) {
    await migrationSql.query(stmt);
  }
}
