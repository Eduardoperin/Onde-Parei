import fs from "node:fs";
import path from "node:path";
import sqlite3 from "sqlite3";

const dbPath = process.env.DB_PATH || "./data/onde_parei.sqlite";
fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });

const sqlite = sqlite3.verbose();
export const db = new sqlite.Database(dbPath);

export function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) reject(err);
      else resolve({ id: this.lastID, changes: this.changes });
    });
  });
}

export function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

export function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

export async function initDb() {
  await run(`
    CREATE TABLE IF NOT EXISTS parking_spots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      accuracy REAL,
      level TEXT NOT NULL DEFAULT '',
      sector TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      photo TEXT,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_parking_spots_status_created
    ON parking_spots (status, created_at DESC)
  `);
}