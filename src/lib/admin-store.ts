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
  active: boolean;
  firstLogin: string;
  lastLogin: string;
  loginCount: number;
}

/** SQLite stores booleans as 0/1 — normalise the `active` flag. */
function toAppUser(row: Omit<AppUser, "active"> & { active: number }): AppUser {
  return { ...row, active: !!row.active };
}

export interface EmailTemplate {
  id: number;
  name: string;
  subject: string;
  body: string;
  toAddr: string | null;
  cc: string | null;
  bcc: string | null;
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
  // Migration: account activation flag (added later).
  const userCols = (
    db.prepare(`PRAGMA table_info(users)`).all() as { name: string }[]
  ).map((c) => c.name);
  if (!userCols.includes("active")) {
    db.exec(`ALTER TABLE users ADD COLUMN active INTEGER NOT NULL DEFAULT 1`);
  }
  // Migration: default To/CC/BCC on email templates (added later).
  const tplCols = (
    db.prepare(`PRAGMA table_info(email_templates)`).all() as { name: string }[]
  ).map((c) => c.name);
  if (!tplCols.includes("to_addr")) {
    db.exec(`ALTER TABLE email_templates ADD COLUMN to_addr TEXT`);
  }
  if (!tplCols.includes("cc")) {
    db.exec(`ALTER TABLE email_templates ADD COLUMN cc TEXT`);
  }
  if (!tplCols.includes("bcc")) {
    db.exec(`ALTER TABLE email_templates ADD COLUMN bcc TEXT`);
  }
  // One-time seed of the default aging-report template (a marker is kept
  // so deleting the template doesn't bring it back on restart).
  db.exec(`CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)`);
  const seeded = db
    .prepare(`SELECT value FROM meta WHERE key = 'default_template_seeded'`)
    .get() as { value: string } | undefined;
  if (!seeded) {
    db.prepare(
      `INSERT INTO email_templates
         (name, subject, body, to_addr, cc, bcc, created_by, created_at)
       VALUES (@name, @subject, @body, NULL, NULL, NULL, 'system', @now)
       ON CONFLICT(name) DO NOTHING`
    ).run({
      name: "Default Aging Report",
      subject: "Customer Aging Report as on {{asOf}}",
      body:
        "Dear Team,\n\nGreetings !\n\n" +
        "Please find the aging report as on {{asOf}}\n" +
        "You can email your suggestions to digitaltransformation@fourthpartner.co.\n\n" +
        "Thanks,\nDigital Transformation",
      now: new Date().toISOString(),
    });
    db.prepare(
      `INSERT INTO meta (key, value) VALUES ('default_template_seeded', '1')`
    ).run();
  }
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
      `SELECT email, name, role, active, first_login AS firstLogin,
              last_login AS lastLogin, login_count AS loginCount
       FROM users WHERE email = ?`
    )
    .get(email.toLowerCase()) as
    | (Omit<AppUser, "active"> & { active: number })
    | undefined;
  return row ? toAppUser(row) : null;
}

export function listUsers(): AppUser[] {
  const rows = getDb()
    .prepare(
      `SELECT email, name, role, active, first_login AS firstLogin,
              last_login AS lastLogin, login_count AS loginCount
       FROM users
       ORDER BY CASE role WHEN 'superadmin' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END,
                last_login DESC`
    )
    .all() as (Omit<AppUser, "active"> & { active: number })[];
  return rows.map(toAppUser);
}

export function isAdmin(email: string): boolean {
  const e = email.toLowerCase();
  if (e === SUPER_ADMIN_EMAIL) return true;
  const u = getUser(e);
  return u?.role === "admin" || u?.role === "superadmin";
}

/**
 * Change a user's role between "admin" and "user", enforced by role:
 * - The super admin's role can never be changed.
 * - Nobody can change their own role.
 * - The super admin can move users admin ↔ user freely.
 * - An admin can promote a user to admin, but cannot demote an admin.
 */
export function setUserRole(
  actorEmail: string,
  email: string,
  role: "admin" | "user"
): AppUser {
  const actor = actorEmail.toLowerCase();
  const e = email.toLowerCase();
  if (e === SUPER_ADMIN_EMAIL) {
    throw new Error("The Super Admin's role cannot be changed");
  }
  if (actor === e) {
    throw new Error("You cannot change your own role");
  }
  const existing = getUser(e);
  if (!existing) throw new Error(`User ${e} not found`);
  const actorRole = getUser(actor)?.role;
  if (actorRole !== "superadmin" && actorRole !== "admin") {
    throw new Error("Admin access required");
  }
  if (
    actorRole === "admin" &&
    existing.role === "admin" &&
    role === "user"
  ) {
    throw new Error("Only the Super Admin can demote an Admin to User");
  }
  getDb().prepare(`UPDATE users SET role = ? WHERE email = ?`).run(role, e);
  return getUser(e)!;
}

/**
 * Activate or deactivate an account, enforced by role:
 * - The super admin's account can never be deactivated.
 * - Nobody can deactivate their own account.
 * - The super admin can (de)activate anyone.
 * - An admin can (de)activate users only — not other admins.
 */
export function setUserActive(
  actorEmail: string,
  email: string,
  active: boolean
): AppUser {
  const actor = actorEmail.toLowerCase();
  const e = email.toLowerCase();
  if (e === SUPER_ADMIN_EMAIL) {
    throw new Error("The Super Admin's account cannot be deactivated");
  }
  if (actor === e) {
    throw new Error("You cannot deactivate your own account");
  }
  const existing = getUser(e);
  if (!existing) throw new Error(`User ${e} not found`);
  const actorRole = getUser(actor)?.role;
  if (actorRole !== "superadmin" && actorRole !== "admin") {
    throw new Error("Admin access required");
  }
  if (actorRole === "admin" && existing.role === "admin") {
    throw new Error(
      "Only the Super Admin can activate or deactivate an Admin's account"
    );
  }
  getDb()
    .prepare(`UPDATE users SET active = ? WHERE email = ?`)
    .run(active ? 1 : 0, e);
  return getUser(e)!;
}

/* -------------------------------- Templates ------------------------------- */

export function listTemplates(): EmailTemplate[] {
  return getDb()
    .prepare(
      `SELECT id, name, subject, body, to_addr AS toAddr, cc, bcc,
              created_by AS createdBy, created_at AS createdAt
       FROM email_templates ORDER BY name`
    )
    .all() as EmailTemplate[];
}

/**
 * Create or update an email template. With an id, the template is
 * updated in place (rename allowed); without one it upserts by name.
 */
export function saveTemplate(t: {
  id?: number;
  name: string;
  subject: string;
  body: string;
  toAddr?: string | null;
  cc?: string | null;
  bcc?: string | null;
  createdBy: string;
}): EmailTemplate {
  const now = new Date().toISOString();
  const params = {
    name: t.name,
    subject: t.subject,
    body: t.body,
    toAddr: t.toAddr?.trim() || null,
    cc: t.cc?.trim() || null,
    bcc: t.bcc?.trim() || null,
  };
  if (t.id) {
    const existing = getTemplate(t.id);
    if (!existing) throw new Error("Template not found");
    getDb()
      .prepare(
        `UPDATE email_templates
         SET name = @name, subject = @subject, body = @body,
             to_addr = @toAddr, cc = @cc, bcc = @bcc
         WHERE id = @id`
      )
      .run({ ...params, id: t.id });
    return getTemplate(t.id)!;
  }
  getDb()
    .prepare(
      `INSERT INTO email_templates
         (name, subject, body, to_addr, cc, bcc, created_by, created_at)
       VALUES (@name, @subject, @body, @toAddr, @cc, @bcc, @createdBy, @now)
       ON CONFLICT(name) DO UPDATE SET
         subject = @subject, body = @body,
         to_addr = @toAddr, cc = @cc, bcc = @bcc`
    )
    .run({ ...params, createdBy: t.createdBy, now });
  return getDb()
    .prepare(
      `SELECT id, name, subject, body, to_addr AS toAddr, cc, bcc,
              created_by AS createdBy, created_at AS createdAt
       FROM email_templates WHERE name = ?`
    )
    .get(t.name) as EmailTemplate;
}

export function getTemplate(id: number): EmailTemplate | null {
  const row = getDb()
    .prepare(
      `SELECT id, name, subject, body, to_addr AS toAddr, cc, bcc,
              created_by AS createdBy, created_at AS createdAt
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
