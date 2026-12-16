import { NextResponse } from 'next/server';
import { Pool } from 'pg';

const globalForPg = globalThis as unknown as { pgPool?: Pool };

function getPool(): Pool | null {
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) return null;
  if (!globalForPg.pgPool) {
    globalForPg.pgPool = new Pool({
      connectionString: url,
      ssl: { rejectUnauthorized: false },
    });
  }
  return globalForPg.pgPool;
}

export async function GET() {
  const pool = getPool();
  if (!pool) {
    return NextResponse.json({ destinations: [], source: 'offline' });
  }
  try {
    const res = await pool.query(
      `SELECT id, type, name, department, designation, block_id, block_name, floor, cabin_number, lat, lng, directions_note, status
       FROM campus_destinations
       ORDER BY block_name ASC, floor ASC, cabin_number ASC`
    );
    return NextResponse.json(
      { destinations: res.rows, source: 'neon' },
      {
        headers: {
          'Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
        },
      }
    );
  } catch (error) {
    return NextResponse.json(
      { destinations: [], source: 'error', message: (error as Error).message },
      { status: 500 }
    );
  }
}
