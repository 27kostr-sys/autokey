// Local, offline database (expo-sqlite). Same table shapes can move into the
// dispatch platform's server database later.
import * as SQLite from "expo-sqlite";
import { KeySystem } from "./progression";

const db = SQLite.openDatabaseSync("autokey.db");

export type Vehicle = {
  id?: number;
  make: string;
  model: string;
  yearFrom: number;
  yearTo: number;
  keySystemId: number | null;
  keyType: string;        // e.g. "Transponder", "Prox / smart", "Remote head"
  chip: string;           // transponder chip
  fccId: string;          // remote FCC ID
  programming: string;    // OBP steps, tool used, PIN needed, etc.
  obdLocation: string;
  tools: string;          // Lishi / decoder / other tools
  notes: string;
};

export function initDb() {
  db.execSync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS key_systems (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      key_blank TEXT DEFAULT '',
      spaces INTEGER NOT NULL,
      min_depth INTEGER NOT NULL,
      max_depth INTEGER NOT NULL,
      macs INTEGER DEFAULT 0,
      door_positions TEXT DEFAULT '[]',
      ignition_positions TEXT DEFAULT '[]',
      trunk_positions TEXT DEFAULT '[]',
      notes TEXT DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS vehicles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      make TEXT NOT NULL,
      model TEXT NOT NULL,
      year_from INTEGER NOT NULL,
      year_to INTEGER NOT NULL,
      key_system_id INTEGER REFERENCES key_systems(id),
      key_type TEXT DEFAULT '',
      chip TEXT DEFAULT '',
      fcc_id TEXT DEFAULT '',
      programming TEXT DEFAULT '',
      obd_location TEXT DEFAULT '',
      tools TEXT DEFAULT '',
      notes TEXT DEFAULT ''
    );
  `);
}

// ---------- Key systems ----------
const rowToSystem = (r: any): KeySystem => ({
  id: r.id,
  name: r.name,
  keyBlank: r.key_blank,
  spaces: r.spaces,
  minDepth: r.min_depth,
  maxDepth: r.max_depth,
  macs: r.macs,
  doorPositions: JSON.parse(r.door_positions),
  ignitionPositions: JSON.parse(r.ignition_positions),
  trunkPositions: JSON.parse(r.trunk_positions),
  notes: r.notes,
});

export function listKeySystems(): KeySystem[] {
  return db.getAllSync("SELECT * FROM key_systems ORDER BY name").map(rowToSystem);
}

export function saveKeySystem(s: KeySystem): number {
  const params = [
    s.name, s.keyBlank, s.spaces, s.minDepth, s.maxDepth, s.macs,
    JSON.stringify(s.doorPositions), JSON.stringify(s.ignitionPositions),
    JSON.stringify(s.trunkPositions), s.notes,
  ];
  if (s.id) {
    db.runSync(
      `UPDATE key_systems SET name=?, key_blank=?, spaces=?, min_depth=?, max_depth=?, macs=?,
       door_positions=?, ignition_positions=?, trunk_positions=?, notes=? WHERE id=?`,
      [...params, s.id]
    );
    return s.id;
  }
  const r = db.runSync(
    `INSERT INTO key_systems (name, key_blank, spaces, min_depth, max_depth, macs,
     door_positions, ignition_positions, trunk_positions, notes) VALUES (?,?,?,?,?,?,?,?,?,?)`,
    params
  );
  return r.lastInsertRowId;
}

export function deleteKeySystem(id: number) {
  db.runSync("UPDATE vehicles SET key_system_id = NULL WHERE key_system_id = ?", [id]);
  db.runSync("DELETE FROM key_systems WHERE id = ?", [id]);
}

// ---------- Vehicles ----------
const rowToVehicle = (r: any): Vehicle => ({
  id: r.id,
  make: r.make,
  model: r.model,
  yearFrom: r.year_from,
  yearTo: r.year_to,
  keySystemId: r.key_system_id,
  keyType: r.key_type,
  chip: r.chip,
  fccId: r.fcc_id,
  programming: r.programming,
  obdLocation: r.obd_location,
  tools: r.tools,
  notes: r.notes,
});

/** Search by text (make/model/FCC/chip) and optional year. */
export function searchVehicles(text: string, year?: number): Vehicle[] {
  const q = `%${text.trim()}%`;
  const rows = year
    ? db.getAllSync(
        `SELECT * FROM vehicles WHERE (make || ' ' || model || ' ' || fcc_id || ' ' || chip) LIKE ?
         AND ? BETWEEN year_from AND year_to ORDER BY make, model, year_from`,
        [q, year]
      )
    : db.getAllSync(
        `SELECT * FROM vehicles WHERE (make || ' ' || model || ' ' || fcc_id || ' ' || chip) LIKE ?
         ORDER BY make, model, year_from`,
        [q]
      );
  return rows.map(rowToVehicle);
}

export function saveVehicle(v: Vehicle): number {
  const params = [
    v.make.trim(), v.model.trim(), v.yearFrom, v.yearTo, v.keySystemId,
    v.keyType, v.chip, v.fccId, v.programming, v.obdLocation, v.tools, v.notes,
  ];
  if (v.id) {
    db.runSync(
      `UPDATE vehicles SET make=?, model=?, year_from=?, year_to=?, key_system_id=?, key_type=?,
       chip=?, fcc_id=?, programming=?, obd_location=?, tools=?, notes=? WHERE id=?`,
      [...params, v.id]
    );
    return v.id;
  }
  const r = db.runSync(
    `INSERT INTO vehicles (make, model, year_from, year_to, key_system_id, key_type, chip, fcc_id,
     programming, obd_location, tools, notes) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    params
  );
  return r.lastInsertRowId;
}

export function deleteVehicle(id: number) {
  db.runSync("DELETE FROM vehicles WHERE id = ?", [id]);
}

/**
 * Restore from an export. Adds to what's already here (doesn't wipe);
 * skips key systems and vehicles that already exist with the same name / make-model-years.
 */
export function importAll(json: string): { systems: number; vehicles: number } {
  const data = JSON.parse(json);
  if (!data || !Array.isArray(data.keySystems) || !Array.isArray(data.vehicles)) {
    throw new Error("That doesn't look like an AutoKey export.");
  }
  let systems = 0, vehicles = 0;
  db.withTransactionSync(() => {
    const existing = listKeySystems();
    const idMap = new Map<number, number>(); // old id -> new id
    for (const ks of data.keySystems as KeySystem[]) {
      const match = existing.find(e => e.name === ks.name);
      if (match) { idMap.set(ks.id!, match.id!); continue; }
      idMap.set(ks.id!, saveKeySystem({ ...ks, id: undefined }));
      systems++;
    }
    const have = searchVehicles("");
    for (const v of data.vehicles as Vehicle[]) {
      const dup = have.some(h => h.make === v.make && h.model === v.model && h.yearFrom === v.yearFrom && h.yearTo === v.yearTo);
      if (dup) continue;
      saveVehicle({ ...v, id: undefined, keySystemId: v.keySystemId != null ? idMap.get(v.keySystemId) ?? null : null });
      vehicles++;
    }
  });
  return { systems, vehicles };
}

/** Everything as JSON, for backup or moving into the dispatch platform later. */
export function exportAll() {
  return JSON.stringify(
    { version: 1, keySystems: listKeySystems(), vehicles: searchVehicles("") },
    null,
    2
  );
}
