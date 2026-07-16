import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

/**
 * Admin store (agingappDB) — application users & roles, email templates,
 * and the sent-email history (with stored PDF attachments).
 *
 * Roles: "superadmin" (fixed: ai@fourthpartner.co) > "admin" > "user".
 * Every new sign-in is auto-registered with the "user" role.
 */
let db: Database.Database | null = null;

export const SUPER_ADMIN_EMAIL = (
  process.env.SUPER_ADMIN_EMAIL ?? "ai@fourthpartner.co"
).toLowerCase();

export type Role = "superadmin" | "admin" | "user";

export interface AppUser {
  email: string;
  name: string;
  role: Role;
  firstLogin: string;
  lastLogin: string;
  loginCount: number;
}

export interface EmailTemplate {
  id: number;
  name: string;
  subject: string;
  body: string;
  createdBy: string;
  createdAt: string;
}

export interface EmailLogEntry {
  id: number;
  templateName: string | null;
  toAddr: string;
  cc: string | null;
  bcc: string | null;
  subject: string;
  body: string;
  asOf: string;
  pdfFile: string | null;
  status: "sent" | "failed";
  error: string | null;
  sentBy: string;
  sentAt: string;
}

function getDb(): Database.Database {
  if (db) return db;
  const dir = path.join(process.cwd(), "data");
  fs.mkdirSync(dir, { recursive: true });
  db = new Database(path.join(dir, "agingapp.db"));
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      email       TEXT PRIMARY KEY,
      name        TEXT NOT NULL DEFAULT '',
      role        TEXT NOT NULL DEFAULT 'user'
                  CHECK (role IN ('superadmin','admin','user')),
      first_login TEXT NOT NULL,
      last_login  TEXT NOT NULL,
      login_count INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS email_templates (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT NOT NULL UNIQUE,
      subject    TEXT NOT NULL,
      body       TEXT NOT NULL,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS email_log (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      template_name TEXT,
      to_addr       TEXT NOT NULL,
      cc            TEXT,
      bcc           TEXT,
      subject       TEXT NOT NULL,
      body          TEXT NOT NULL,
      as_of         TEXT NOT NULL,
      pdf_file      TEXT,
      status        TEXT NOT NULL CHECK (status IN ('sent','failed')),
      error         TEXT,
      sent_by       TEXT NOT NULL,
      sent_at       TEXT NOT NULL
    );
  `);
  return db;
}

/* ---------------------------------- Users --------------------------------- */

/**
 * Register/refresh a user at login. New users get the "user" role by
 * default; the super admin is always "superadmin". An existing user's
 * role is never touched here, but their Graph display name is refreshed.
 */
export function upsertUserLogin(email: string, name: string): AppUser {
  const e = email.toLowerCase();
  const role: Role = e === SUPER_ADMIN_EMAIL ? "superadmin" : "user";
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO users (email, name, role, first_login, last_login, login_count)
       VALUES (@e, @name, @role, @now, @now, 1)
       ON CONFLICT(email) DO UPDATE SET
         name = CASE WHEN @name <> '' THEN @name ELSE name END,
         role = CASE WHEN email = @superAdmin THEN 'superadmin' ELSE role END,
         last_login = @now,
         login_count = login_count + 1`
    )
    .run({ e, name, role, now, superAdmin: SUPER_ADMIN_EMAIL });
  return getUser(e)!;
}

export function getUser(email: string): AppUser | null {
  const row = getDb()
    .prepare(
      `SELECT email, name, role, first_login AS firstLogin,
              last_login AS lastLogin, login_count AS loginCount
       FROM users WHERE email = ?`
    )
    .get(email.toLowerCase()) as AppUser | undefined;
  return row ?? null;
}

export function listUsers(): AppUser[] {
  return getDb()
    .prepare(
      `SELECT email, name, role, first_login AS firstLogin,
              last_login AS lastLogin, login_count AS loginCount
       FROM users
       ORDER BY CASE role WHEN 'superadmin' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END,
                last_login DESC`
    )
    .all() as AppUser[];
}

export function isAdmin(email: string): boolean {
  const e = email.toLowerCase();
  if (e === SUPER_ADMIN_EMAIL) return true;
  const u = getUser(e);
  return u?.role === "admin" || u?.role === "superadmin";
}

/**
 * Change a user's role between "admin" and "user".
 * The super admin's role can never be changed.
 */
export function setUserRole(email: string, role: "admin" | "user"): AppUser {
  const e = email.toLowerCase();
  if (e === SUPER_ADMIN_EMAIL) {
    throw new Error("The super admin's role cannot be changed");
  }
  const existing = getUser(e);
  if (!existing) throw new Error(`User ${e} not found`);
  getDb().prepare(`UPDATE users SET role = ? WHERE email = ?`).run(role, e);
  return getUser(e)!;
}

/* -------------------------------- Templates ------------------------------- */

export function listTemplates(): EmailTemplate[] {
  return getDb()
    .prepare(
      `SELECT id, name, subject, body, created_by AS createdBy,
              created_at AS createdAt
       FROM email_templates ORDER BY name`
    )
    .all() as EmailTemplate[];
}

export function saveTemplate(t: {
  name: string;
  subject: string;
  body: string;
  createdBy: string;
}): EmailTemplate {
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO email_templates (name, subject, body, created_by, created_at)
       VALUES (@name, @subject, @body, @createdBy, @now)
       ON CONFLICT(name) DO UPDATE SET
         subject = @subject, body = @body`
    )
    .run({ ...t, now });
  return getDb()
    .prepare(
      `SELECT id, name, subject, body, created_by AS createdBy,
              created_at AS createdAt
       FROM email_templates WHERE name = ?`
    )
    .get(t.name) as EmailTemplate;
}

export function getTemplate(id: number): EmailTemplate | null {
  const row = getDb()
    .prepare(
      `SELECT id, name, subject, body, created_by AS createdBy,
              created_at AS createdAt
       FROM email_templates WHERE id = ?`
    )
    .get(id) as EmailTemplate | undefined;
  return row ?? null;
}

export function deleteTemplate(id: number): void {
  getDb().prepare(`DELETE FROM email_templates WHERE id = ?`).run(id);
}

/* ------------------------------- Email history ---------------------------- */

export function logEmail(entry: {
  templateName: string | null;
  toAddr: string;
  cc: string | null;
  bcc: string | null;
  subject: string;
  body: string;
  asOf: string;
  pdfFile: string | null;
  status: "sent" | "failed";
  error: string | null;
  sentBy: string;
}): EmailLogEntry {
  const sentAt = new Date().toISOString();
  const info = getDb()
    .prepare(
      `INSERT INTO email_log
         (template_name, to_addr, cc, bcc, subject, body, as_of,
          pdf_file, status, error, sent_by, sent_at)
       VALUES
         (@templateName, @toAddr, @cc, @bcc, @subject, @body, @asOf,
          @pdfFile, @status, @error, @sentBy, @sentAt)`
    )
    .run({ ...entry, sentAt });
  return getEmailLogEntry(Number(info.lastInsertRowid))!;
}

export function getEmailLogEntry(id: number): EmailLogEntry | null {
  const row = getDb()
    .prepare(
      `SELECT id, template_name AS templateName, to_addr AS toAddr, cc, bcc,
              subject, body, as_of AS asOf, pdf_file AS pdfFile,
              status, error, sent_by AS sentBy, sent_at AS sentAt
       FROM email_log WHERE id = ?`
    )
    .get(id) as EmailLogEntry | undefined;
  return row ?? null;
}

export function listEmailHistory(): EmailLogEntry[] {
  return getDb()
    .prepare(
      `SELECT id, template_name AS templateName, to_addr AS toAddr, cc, bcc,
              subject, body, as_of AS asOf, pdf_file AS pdfFile,
              status, error, sent_by AS sentBy, sent_at AS sentAt
       FROM email_log ORDER BY sent_at DESC`
    )
    .all() as EmailLogEntry[];
}
