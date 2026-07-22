import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

/**
 * Shared better-sqlite3 opener for the app's local SQLite stores.
 *
 * WAL journal mode requires a shared-memory (mmap) file and byte-range
 * locking, which some deployment volumes — SMB/CIFS network shares,
 * mapped drives, and certain container bind mounts — do not support. On
 * those filesystems WAL reads can still succeed while writes and
 * checkpoints fail with "disk I/O error", leaving the -wal file growing
 * and, e.g., snapshot deletes silently failing.
 *
 * To stay robust everywhere we:
 *   1. set a busy timeout so brief lock contention retries instead of
 *      failing immediately;
 *   2. try WAL and, if that fails or a probe write fails, fall back to
 *      the DELETE (rollback-journal) mode, which works on network
 *      filesystems;
 *   3. checkpoint/truncate any pre-existing WAL on open so a stuck -wal
 *      left by an earlier WAL run is flushed into the main database.
 */
export function openDatabase(fileName: string): Database.Database {
  const dir = path.join(process.cwd(), "data");
  fs.mkdirSync(dir, { recursive: true });
  const db = new Database(path.join(dir, fileName));

  // Retry on lock contention (5s) before surfacing SQLITE_BUSY.
  db.pragma("busy_timeout = 5000");

  let journalMode = "delete";
  try {
    const res = db.pragma("journal_mode = WAL") as Array<{
      journal_mode?: string;
    }>;
    journalMode = res?.[0]?.journal_mode?.toLowerCase() ?? "delete";
  } catch {
    journalMode = "delete";
  }

  if (journalMode === "wal") {
    // WAL was accepted — verify writes actually work on this volume by
    // flushing the WAL. If the checkpoint fails, the filesystem doesn't
    // properly support WAL, so fall back to rollback-journal mode.
    try {
      db.pragma("wal_checkpoint(TRUNCATE)");
    } catch {
      db.pragma("journal_mode = DELETE");
    }
  } else if (journalMode !== "delete") {
    // Any other reported mode (e.g. when WAL was rejected) — normalise to
    // the widely compatible rollback journal.
    db.pragma("journal_mode = DELETE");
  }

  return db;
}
