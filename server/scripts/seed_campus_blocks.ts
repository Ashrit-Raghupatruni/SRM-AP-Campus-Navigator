import '../env';
import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';

async function seedCampusBlocks() {
  const databaseUrl = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is missing in .env / .env.local');
  }

  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: { rejectUnauthorized: false },
  });

  const geojsonPath = path.resolve(process.cwd(), 'web/public/data/campus_all.geojson');
  const raw = fs.readFileSync(geojsonPath, 'utf-8');
  const data = JSON.parse(raw) as { features: any[] };

  const ids: string[] = [];
  const names: string[] = [];
  const categories: (string | null)[] = [];
  const lats: number[] = [];
  const lngs: number[] = [];

  const seen = new Set<string>();
  data.features.forEach((f, idx) => {
    const rawName = f?.properties?.name;
    if (!rawName) return;
    const cleanName = String(rawName).replace(/\s*\([^)]*\)/g, '').trim();
    if (!cleanName || seen.has(cleanName.toLowerCase())) return;
    seen.add(cleanName.toLowerCase());

    const ring = f.geometry?.coordinates?.[0] || [];
    const avgLng = ring.length ? ring.reduce((s: number, c: number[]) => s + c[0], 0) / ring.length : 80.508;
    const avgLat = ring.length ? ring.reduce((s: number, c: number[]) => s + c[1], 0) / ring.length : 16.464;

    ids.push(String(f.properties['@id'] || f.id || `blk_${idx}`));
    names.push(cleanName);
    categories.push(f.properties.category || f.properties.building || 'Campus');
    lats.push(avgLat);
    lngs.push(avgLng);
  });

  await pool.query(
    `CREATE TABLE IF NOT EXISTS campus_blocks (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT,
      lat DOUBLE PRECISION NOT NULL,
      lng DOUBLE PRECISION NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`
  );

  await pool.query('DELETE FROM campus_blocks');
  await pool.query(
    `INSERT INTO campus_blocks (id, name, category, lat, lng, updated_at)
     SELECT id, name, category, lat, lng, NOW()
     FROM UNNEST($1::text[], $2::text[], $3::text[], $4::double precision[], $5::double precision[])
     AS t(id, name, category, lat, lng)
     ON CONFLICT (id) DO UPDATE SET
       name = EXCLUDED.name,
       category = EXCLUDED.category,
       lat = EXCLUDED.lat,
       lng = EXCLUDED.lng,
       updated_at = NOW()`,
    [ids, names, categories, lats, lngs]
  );

  console.log(`Seeded ${ids.length} campus blocks into campus_blocks.`);
  await pool.end();
}

seedCampusBlocks()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Seed blocks failed:', err);
    process.exit(1);
  });
