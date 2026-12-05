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

/**
 * Modelo relacional:
 *   users (1) ──< parking_spots (N)
 * Cada vaga pertence a um usuário (user_id, chave estrangeira com ON DELETE CASCADE).
 */
export async function initDb() {
  // SQLite só respeita chaves estrangeiras se isto estiver ligado em cada conexão.
  await run("PRAGMA foreign_keys = ON");

  await run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS parking_spots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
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

  // Migração: bancos criados antes da autenticação não têm a coluna user_id.
  const columns = await all("PRAGMA table_info(parking_spots)");
  if (!columns.some((c) => c.name === "user_id")) {
    await run("ALTER TABLE parking_spots ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE");
  }

  await run("DROP INDEX IF EXISTS idx_parking_spots_status_created");
  await run(`
    CREATE INDEX IF NOT EXISTS idx_parking_spots_user_status_created
    ON parking_spots (user_id, status, created_at DESC)
  `);
}
