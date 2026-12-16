import '../env';
import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';

interface RoomFeature {
  type: 'Feature';
  properties: {
    roomId: string;
    blockId: string;
    blockName: string;
    roomNo: string;
    normalizedRoomNo?: string;
    floor: number;
    roomType?: string;
    description?: string;
    locationStatus?: string;
    sourceDataset?: string;
  };
  geometry: {
    type: 'Point';
    coordinates: [number, number]; // [lng, lat]
  };
}

async function seedQgisRooms() {
  const databaseUrl = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is missing in .env / .env.local');
  }

  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: { rejectUnauthorized: false },
  });

  const dbQuery = <T = any>(text: string, params: any[] = []) => pool.query<T>(text, params);

  const geojsonPath = path.resolve(process.cwd(), 'web/public/data/srmap_rooms_all.geojson');
  const raw = fs.readFileSync(geojsonPath, 'utf-8');
  const data = JSON.parse(raw) as { features: RoomFeature[] };

  if (!Array.isArray(data.features) || data.features.length === 0) {
    throw new Error(`No features found in ${geojsonPath}`);
  }

  // Remove all unnecessary static/seeded data first
  await dbQuery('DELETE FROM campus_destinations');

  const ids: string[] = [];
  const names: string[] = [];
  const departments: (string | null)[] = [];
  const designations: (string | null)[] = [];
  const blockIds: string[] = [];
  const blockNames: string[] = [];
  const floors: number[] = [];
  const cabinNumbers: string[] = [];
  const lats: number[] = [];
  const lngs: number[] = [];
  const directionsNotes: string[] = [];

  let muraliMatched = false;

  for (const feature of data.features) {
    const props = feature.properties;
    const [lng, lat] = feature.geometry.coordinates;

    const isMurali =
      props.blockName === 'Vikram Sarabhai Block' &&
      (props.normalizedRoomNo === 'v204' || props.roomNo?.replace(/\s|-/g, '').toLowerCase() === 'v204');

    if (isMurali) {
      muraliMatched = true;
    }

    ids.push(props.roomId);
    names.push(isMurali ? 'Dr Murali Krishna Enduri' : '');
    departments.push(isMurali ? 'Computer Science and Engineering' : null);
    designations.push(isMurali ? 'Professor' : null);
    blockIds.push(props.blockId);
    blockNames.push(props.blockName);
    floors.push(props.floor);
    cabinNumbers.push(props.roomNo);
    lats.push(lat);
    lngs.push(lng);
    directionsNotes.push(
      isMurali
        ? 'Second floor, opposite CSE dept office'
        : props.description ?? `${props.blockName} - ${props.roomNo} (Floor ${props.floor})`
    );
  }

  // Fallback if V-204 wasn't in srmap_rooms_all.geojson
  if (!muraliMatched) {
    ids.push('fac_murali_krishna_enduri');
    names.push('Dr Murali Krishna Enduri');
    departments.push('Computer Science and Engineering');
    designations.push('Professor');
    blockIds.push('srmap_bldg_9');
    blockNames.push('Vikram Sarabhai Block');
    floors.push(2);
    cabinNumbers.push('V - 204');
    lats.push(16.4646124);
    lngs.push(80.5078653);
    directionsNotes.push('Second floor, opposite CSE dept office');
  }

  // Single bulk INSERT via UNNEST (eliminates 581-query N+1 loop)
  await dbQuery(
    `INSERT INTO campus_destinations (
      id, type, name, department, designation, parent_lab_id, equipment_type,
      block_id, block_name, floor, cabin_number, lat, lng, directions_note,
      photo_key, status, verified_by, updated_at
    )
    SELECT
      id, 'faculty', name, department, designation, NULL, NULL,
      block_id, block_name, floor, cabin_number, lat, lng, directions_note,
      NULL, 'verified', 'qgis_import', NOW()
    FROM UNNEST(
      $1::text[], $2::text[], $3::text[], $4::text[],
      $5::text[], $6::text[], $7::int[], $8::text[],
      $9::double precision[], $10::double precision[], $11::text[]
    ) AS t(id, name, department, designation, block_id, block_name, floor, cabin_number, lat, lng, directions_note)
    ON CONFLICT (id) DO UPDATE SET
      name = EXCLUDED.name,
      department = EXCLUDED.department,
      designation = EXCLUDED.designation,
      block_id = EXCLUDED.block_id,
      block_name = EXCLUDED.block_name,
      floor = EXCLUDED.floor,
      cabin_number = EXCLUDED.cabin_number,
      lat = EXCLUDED.lat,
      lng = EXCLUDED.lng,
      directions_note = EXCLUDED.directions_note,
      status = EXCLUDED.status,
      verified_by = EXCLUDED.verified_by,
      updated_at = NOW()`,
    [ids, names, departments, designations, blockIds, blockNames, floors, cabinNumbers, lats, lngs, directionsNotes]
  );

  const inserted = ids.length;

  const countRes = await dbQuery<{ count: string }>('SELECT COUNT(*)::text AS count FROM campus_destinations');
  const namedRes = await dbQuery<{ id: string; name: string; block_name: string; cabin_number: string }>(
    "SELECT id, name, block_name, cabin_number FROM campus_destinations WHERE name <> ''"
  );

  console.log(`Seeded ${inserted} rows. Total in campus_destinations: ${countRes.rows[0]?.count}`);
  console.log('Named faculty rows:', JSON.stringify(namedRes.rows, null, 2));
  await pool.end();
}

seedQgisRooms()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
