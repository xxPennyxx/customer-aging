import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

/**
 * better-sqlite3 access store — records every granted sign-in so
 * admins can audit who is using the dashboard.
 */
let db: Database.Database | null = null;

function getDb(): Database.Database {
  if (db) return db;
  const dir = path.join(process.cwd(), "data");
  fs.mkdirSync(dir, { recursive: true });
  db = new Database(path.join(dir, "access.db"));
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS access_log (
      email       TEXT PRIMARY KEY,
      name        TEXT,
      first_login TEXT NOT NULL,
      last_login  TEXT NOT NULL,
      login_count INTEGER NOT NULL DEFAULT 0
    );
  `);
  return db;
}

export function recordLogin(email: string, name: string): void {
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO access_log (email, name, first_login, last_login, login_count)
       VALUES (@email, @name, @now, @now, 1)
       ON CONFLICT(email) DO UPDATE SET
         name = @name,
         last_login = @now,
         login_count = login_count + 1`
    )
    .run({ email: email.toLowerCase(), name, now });
}

export function listAccess(): unknown[] {
  return getDb()
    .prepare(`SELECT * FROM access_log ORDER BY last_login DESC`)
    .all();
}
