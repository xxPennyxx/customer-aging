"use client";

import { useEffect, useState } from "react";
import {
  Crown,
  Database,
  Download,
  DownloadCloud,
  FileText,
  History,
  Loader2,
  Mail,
  Pencil,
  Plus,
  Send,
  Shield,
  Trash2,
  UserCheck,
  Users,
  UserX,
  X,
} from "lucide-react";

/* ---------------------------------- Types --------------------------------- */

interface AppUser {
  email: string;
  name: string;
  role: "superadmin" | "admin" | "user";
  active: boolean;
  firstLogin: string;
  lastLogin: string;
  loginCount: number;
}

interface EmailTemplate {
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

interface EmailLogEntry {
  id: number;
  templateName: string | null;
  toAddr: string;
  cc: string | null;
  bcc: string | null;
  subject: string;
  asOf: string;
  pdfFile: string | null;
  status: "sent" | "failed";
  error: string | null;
  sentBy: string;
  sentAt: string;
}

interface Props {
  currentEmail: string;
  currentRole: "superadmin" | "admin" | "user";
  /** Called after the display months change or a data sync completes. */
  onDataChanged?: () => void;
}

interface SnapshotInfo {
  asOf: string;
  syncedAt: string;
  rowCount: number;
}

/* --------------------------------- Helpers -------------------------------- */

function fmtDmy(ymd: string): string {
  const [y, m, d] = ymd.split("-");
  return `${d}-${m}-${y}`;
}

function fmtDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Chip-style email input — type an address and press Enter (or comma)
 * to add it. Value is kept as a comma-separated string for the API.
 */
function EmailChipsInput({
  placeholder,
  value,
  onChange,
}: {
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const emails = value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  function commit() {
    const e = draft.trim().replace(/,+$/, "").toLowerCase();
    if (!e) return;
    if (!/^\S+@\S+\.\S+$/.test(e)) return; // keep the draft so it can be fixed
    if (!emails.includes(e)) onChange([...emails, e].join(", "));
    setDraft("");
  }

  function removeAt(i: number) {
    onChange(emails.filter((_, j) => j !== i).join(", "));
  }

  return (
    <div className="flex w-full flex-wrap items-center gap-1 rounded-lg border border-solar-200 bg-white px-2 py-1.5 focus-within:border-solar-400">
      {emails.map((e, i) => (
        <span
          key={e}
          className="flex items-center gap-1 rounded-full border border-solar-200 bg-solar-50 px-2 py-0.5 text-[11px] text-solar-900"
        >
          {e}
          <button
            onClick={() => removeAt(i)}
            className="text-stone-400 hover:text-red-600"
            title={`Remove ${e}`}
          >
            <X size={10} />
          </button>
        </span>
      ))}
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            commit();
          } else if (e.key === "Backspace" && !draft && emails.length > 0) {
            removeAt(emails.length - 1);
          }
        }}
        onBlur={commit}
        placeholder={emails.length === 0 ? placeholder : ""}
        className="min-w-[110px] flex-1 bg-transparent px-1 py-0.5 text-xs outline-none"
      />
    </div>
  );
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    cache: "no-store",
    ...init,
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Request failed");
  return data as T;
}

/* ------------------------------- Main component --------------------------- */

export default function AdminPage({
  currentEmail,
  currentRole,
  onDataChanged,
}: Props) {
  const [tab, setTab] = useState<"users" | "email" | "data">("users");

  const tabs = [
    { id: "users" as const, label: "Users", icon: <Users size={14} /> },
    { id: "email" as const, label: "Email", icon: <Mail size={14} /> },
    { id: "data" as const, label: "Data", icon: <Database size={14} /> },
  ];

  return (
    <div className="space-y-5">
      <div className="flex w-fit gap-1 rounded-xl border border-solar-200 bg-white p-1 text-xs font-semibold shadow-sm">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-1.5 rounded-lg px-4 py-2 transition ${
              tab === t.id
                ? "bg-solar-500 text-white"
                : "text-stone-500 hover:bg-solar-50"
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {tab === "users" && (
        <UsersTab currentEmail={currentEmail} currentRole={currentRole} />
      )}
      {tab === "email" && <EmailTab />}
      {tab === "data" && <DataTab onDataChanged={onDataChanged} />}
    </div>
  );
}

/* -------------------------------- Data tab -------------------------------- */

function fmtDate(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/** Monthly POWERBI update + stored snapshots (moved from Profile). */
function todayYmd(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function DataTab({ onDataChanged }: { onDataChanged?: () => void }) {
  const [snapshots, setSnapshots] = useState<SnapshotInfo[]>([]);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [asOf, setAsOf] = useState<string>(todayYmd());
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadSnapshots() {
    try {
      const d = await api<{ snapshots: SnapshotInfo[] }>("/api/aging/profile");
      setSnapshots(d.snapshots);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load snapshots");
    }
  }

  useEffect(() => {
    loadSnapshots();
  }, []);

  /** "View this date" — selects the snapshot's month app-wide. */
  async function viewMonth(date: string) {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const d = await api<{ snapshots: SnapshotInfo[] }>(
        "/api/aging/profile",
        {
          method: "POST",
          body: JSON.stringify({ months: [date.slice(0, 7)] }),
        }
      );
      setSnapshots(d.snapshots);
      setMessage(
        `The app now shows aging as of ${fmtDate(
          date
        )}. You can change or add months from the "Aging as of" filter on any report page.`
      );
      onDataChanged?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function syncNow() {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf)) {
      setError("Please choose a valid as-of date.");
      return;
    }
    setSyncing(true);
    setError(null);
    setMessage(null);
    try {
      const d = await api<{ snapshot: SnapshotInfo }>("/api/aging/sync", {
        method: "POST",
        body: JSON.stringify({ asOf }),
      });
      setMessage(
        `Updated from POWERBI — ${d.snapshot.rowCount} rows stored as of ${fmtDate(
          d.snapshot.asOf
        )}.`
      );
      await loadSnapshots();
      onDataChanged?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sync failed");
    } finally {
      setSyncing(false);
    }
  }

  async function removeSnapshot(date: string) {
    if (
      !window.confirm(
        `Delete the snapshot as of ${fmtDate(
          date
        )}? This permanently removes that stored aging data and cannot be undone.`
      )
    ) {
      return;
    }
    setDeleting(date);
    setError(null);
    setMessage(null);
    try {
      await api(`/api/aging/sync?asOf=${encodeURIComponent(date)}`, {
        method: "DELETE",
      });
      setMessage(`Snapshot as of ${fmtDate(date)} deleted.`);
      await loadSnapshots();
      onDataChanged?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete snapshot");
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="space-y-5">
      {(message || error) && (
        <div
          className={`dash-card card p-4 text-sm ${
            error
              ? "border-red-100 bg-red-50/80 text-red-800"
              : "border-emerald-100 bg-emerald-50/80 text-emerald-800"
          }`}
        >
          {error ?? message}
        </div>
      )}

      {/* Monthly update */}
      <section className="dash-card card space-y-4 p-6">
        <div className="flex items-center gap-2">
          <DownloadCloud size={18} className="text-solar-600" />
          <h2 className="text-sm font-bold text-daylight-700">
            Monthly data update
          </h2>
        </div>
        <p className="text-xs text-stone-500">
          Trigger this on the last date of every month. It pulls the full
          aging dataset from the POWERBI server (BYOD) and stores it in the
          app database under the chosen as-of date, replacing any existing
          data for that date.
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <label className="block text-[11px] font-semibold text-stone-500">
            Fetch aging data as of
            <input
              type="date"
              value={asOf}
              max={todayYmd()}
              onChange={(e) => setAsOf(e.target.value)}
              disabled={syncing}
              className="mt-1 block rounded-lg border border-solar-200 px-3 py-2 text-xs font-normal outline-none focus:border-solar-400 disabled:opacity-50"
            />
          </label>
          <button
            onClick={syncNow}
            disabled={syncing}
            className="flex items-center gap-1.5 rounded-lg bg-solar-500 px-4 py-2 text-xs font-semibold text-white hover:bg-solar-600 disabled:opacity-50"
          >
            {syncing ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <DownloadCloud size={13} />
            )}
            {syncing ? "Updating from POWERBI…" : "Update data now"}
          </button>
        </div>
        <p className="text-[11px] text-stone-400">
          Note: POWERBI holds only the current aging position, so the pulled
          figures reflect today&apos;s balances. Choosing a past date stores
          those figures under that date&apos;s label — useful for
          back-dating a month-end snapshot you forgot to run.
        </p>
      </section>

      {/* Stored snapshots */}
      <section className="dash-card card space-y-4 p-6">
        <div className="flex items-center gap-2">
          <Database size={18} className="text-solar-600" />
          <h2 className="text-sm font-bold text-daylight-700">
            Stored snapshots
          </h2>
        </div>
        {snapshots.length === 0 ? (
          <p className="text-xs text-stone-400">
            No snapshots stored yet — run an update.
          </p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-solar-100 text-[10px] uppercase tracking-wide text-stone-400">
                <th className="py-2 pr-4">As of</th>
                <th className="py-2 pr-4">Rows</th>
                <th className="py-2 pr-4">Last updated</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody>
              {snapshots.map((s) => (
                <tr key={s.asOf} className="border-b border-solar-50">
                  <td className="py-2 pr-4 font-semibold text-daylight-700">
                    {fmtDate(s.asOf)}
                  </td>
                  <td className="py-2 pr-4">
                    {s.rowCount.toLocaleString("en-IN")}
                  </td>
                  <td className="py-2 pr-4 text-stone-500">
                    {fmtDateTime(s.syncedAt)}
                  </td>
                  <td className="py-2 text-right">
                    <span className="inline-flex items-center justify-end gap-2">
                      <button
                        onClick={() => viewMonth(s.asOf)}
                        disabled={saving || deleting === s.asOf}
                        className="rounded-md border border-solar-200 px-2 py-1 text-[11px] text-solar-800 hover:bg-solar-50 disabled:opacity-50"
                      >
                        View this date
                      </button>
                      <button
                        onClick={() => removeSnapshot(s.asOf)}
                        disabled={deleting === s.asOf}
                        title={`Delete the snapshot as of ${fmtDate(s.asOf)}`}
                        className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2 py-1 text-[11px] text-red-700 hover:bg-red-50 disabled:opacity-50"
                      >
                        {deleting === s.asOf ? (
                          <Loader2 size={11} className="animate-spin" />
                        ) : (
                          <Trash2 size={11} />
                        )}
                        Delete
                      </button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

/* -------------------------------- Users tab ------------------------------- */

function UsersTab({
  currentEmail,
  currentRole,
}: {
  currentEmail: string;
  currentRole: "superadmin" | "admin" | "user";
}) {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isSuper = currentRole === "superadmin";

  /**
   * Role rules: the super admin can move anyone between Admin and User;
   * an admin can only promote Users (never demote an Admin). Nobody can
   * change their own role, and the super admin can't be touched at all.
   */
  function canEditRole(u: AppUser): boolean {
    if (u.role === "superadmin" || u.email === currentEmail) return false;
    if (isSuper) return true;
    return u.role === "user";
  }

  /**
   * Activation rules: the super admin can (de)activate anyone; an admin
   * can only (de)activate Users. Nobody can deactivate themselves or
   * the super admin.
   */
  function canToggleActive(u: AppUser): boolean {
    if (u.role === "superadmin" || u.email === currentEmail) return false;
    if (isSuper) return true;
    return u.role === "user";
  }

  useEffect(() => {
    api<{ users: AppUser[] }>("/api/admin/users")
      .then((d) => setUsers(d.users))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  async function changeRole(email: string, role: "admin" | "user") {
    setBusy(email);
    setError(null);
    try {
      const d = await api<{ users: AppUser[] }>("/api/admin/users", {
        method: "PATCH",
        body: JSON.stringify({ email, role }),
      });
      setUsers(d.users);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Role change failed");
    } finally {
      setBusy(null);
    }
  }

  async function changeActive(email: string, active: boolean) {
    setBusy(email);
    setError(null);
    try {
      const d = await api<{ users: AppUser[] }>("/api/admin/users", {
        method: "PATCH",
        body: JSON.stringify({ email, active }),
      });
      setUsers(d.users);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed");
    } finally {
      setBusy(null);
    }
  }

  if (loading) {
    return (
      <div className="card flex items-center gap-3 p-10 text-sm text-stone-500">
        <Loader2 className="animate-spin text-solar-500" size={18} />
        Loading users…
      </div>
    );
  }

  return (
    <section className="dash-card card space-y-4 p-6">
      <div className="flex items-center gap-2">
        <Users size={18} className="text-solar-600" />
        <h2 className="text-sm font-bold text-daylight-700">
          Users connected to this application
        </h2>
      </div>
      {error && (
        <p className="rounded-lg border border-red-100 bg-red-50/80 p-3 text-xs text-red-800">
          {error}
        </p>
      )}
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-solar-100 text-[10px] uppercase tracking-wide text-stone-400">
            <th className="py-2 pr-4">Name</th>
            <th className="py-2 pr-4">Email</th>
            <th className="py-2 pr-4">Role</th>
            <th className="py-2 pr-4">Account</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr
              key={u.email}
              className={`border-b border-solar-50 ${
                u.active ? "" : "opacity-60"
              }`}
            >
              <td className="py-2.5 pr-4 font-semibold text-daylight-700">
                {u.name || u.email.split("@")[0]}
                {u.email === currentEmail && (
                  <span className="ml-1.5 text-[10px] font-normal text-stone-400">
                    (you)
                  </span>
                )}
              </td>
              <td className="py-2.5 pr-4 text-stone-500">{u.email}</td>
              <td className="py-2.5 pr-4">
                {canEditRole(u) ? (
                  <span className="inline-flex items-center gap-1.5">
                    <select
                      value={u.role}
                      onChange={(e) =>
                        changeRole(u.email, e.target.value as "admin" | "user")
                      }
                      disabled={busy === u.email}
                      className="rounded-md border border-solar-200 bg-white px-2 py-1 text-[11px] text-solar-800 outline-none focus:border-solar-400 disabled:opacity-50"
                    >
                      <option value="admin">Admin</option>
                      <option value="user">User</option>
                    </select>
                    {busy === u.email && (
                      <Loader2
                        size={11}
                        className="animate-spin text-solar-500"
                      />
                    )}
                  </span>
                ) : (
                  <RoleBadge role={u.role} />
                )}
              </td>
              <td className="py-2.5 pr-4">
                <span className="inline-flex items-center gap-2">
                  {u.active ? (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      Active
                    </span>
                  ) : (
                    <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                      Deactivated
                    </span>
                  )}
                  {canToggleActive(u) && (
                    <button
                      onClick={() => changeActive(u.email, !u.active)}
                      disabled={busy === u.email}
                      title={
                        u.active
                          ? "Deactivate this account — the user will no longer be able to sign in"
                          : "Reactivate this account"
                      }
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] disabled:opacity-50 ${
                        u.active
                          ? "border-red-200 text-red-700 hover:bg-red-50"
                          : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                      }`}
                    >
                      {u.active ? (
                        <>
                          <UserX size={11} /> Deactivate
                        </>
                      ) : (
                        <>
                          <UserCheck size={11} /> Activate
                        </>
                      )}
                    </button>
                  )}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-[11px] text-stone-400">
        New sign-ins are given the User role automatically and start
        active. The Super Admin can change anyone&apos;s role or account
        status; Admins can promote Users and (de)activate Users only —
        they cannot touch other Admins or the Super Admin. Nobody can
        change their own role or deactivate their own account.
        Deactivated accounts cannot sign in.
      </p>
    </section>
  );
}

function RoleBadge({ role }: { role: AppUser["role"] }) {
  if (role === "superadmin") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
        <Crown size={10} /> Super Admin
      </span>
    );
  }
  if (role === "admin") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
        <Shield size={10} /> Admin
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-600">
      User
    </span>
  );
}

/* -------------------------------- Email tab ------------------------------- */

function EmailTab() {
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [history, setHistory] = useState<EmailLogEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Template editor
  const [editingId, setEditingId] = useState<number | null>(null);
  const [tplName, setTplName] = useState("");
  const [tplSubject, setTplSubject] = useState("");
  const [tplBody, setTplBody] = useState("");
  const [tplTo, setTplTo] = useState("");
  const [tplCc, setTplCc] = useState("");
  const [tplBcc, setTplBcc] = useState("");
  const [savingTpl, setSavingTpl] = useState(false);

  // Compose
  const [templateId, setTemplateId] = useState<number | "">("");
  const [to, setTo] = useState("");
  const [cc, setCc] = useState("");
  const [bcc, setBcc] = useState("");
  const [asOf, setAsOf] = useState("");
  const [sending, setSending] = useState(false);

  async function refresh() {
    try {
      const [t, h] = await Promise.all([
        api<{ templates: EmailTemplate[] }>("/api/admin/templates"),
        api<{ history: EmailLogEntry[] }>("/api/admin/email/history"),
      ]);
      setTemplates(t.templates);
      setHistory(h.history);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  function resetEditor() {
    setEditingId(null);
    setTplName("");
    setTplSubject("");
    setTplBody("");
    setTplTo("");
    setTplCc("");
    setTplBcc("");
  }

  function startEdit(t: EmailTemplate) {
    setEditingId(t.id);
    setTplName(t.name);
    setTplSubject(t.subject);
    setTplBody(t.body);
    setTplTo(t.toAddr ?? "");
    setTplCc(t.cc ?? "");
    setTplBcc(t.bcc ?? "");
    setMessage(null);
    setError(null);
  }

  async function saveTemplate() {
    setSavingTpl(true);
    setError(null);
    setMessage(null);
    try {
      const d = await api<{ templates: EmailTemplate[] }>(
        "/api/admin/templates",
        {
          method: "POST",
          body: JSON.stringify({
            id: editingId ?? undefined,
            name: tplName,
            subject: tplSubject,
            body: tplBody,
            to: tplTo,
            cc: tplCc,
            bcc: tplBcc,
          }),
        }
      );
      setTemplates(d.templates);
      setMessage(
        editingId
          ? `Template "${tplName}" updated.`
          : `Template "${tplName}" saved.`
      );
      resetEditor();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save template");
    } finally {
      setSavingTpl(false);
    }
  }

  async function removeTemplate(id: number) {
    setError(null);
    try {
      const d = await api<{ templates: EmailTemplate[] }>(
        `/api/admin/templates?id=${id}`,
        { method: "DELETE" }
      );
      setTemplates(d.templates);
      if (templateId === id) setTemplateId("");
      if (editingId === id) resetEditor();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete template");
    }
  }

  async function send() {
    setSending(true);
    setError(null);
    setMessage(null);
    try {
      const d = await api<{ entry: EmailLogEntry }>("/api/admin/email/send", {
        method: "POST",
        body: JSON.stringify({
          templateId: templateId === "" ? undefined : templateId,
          to,
          cc,
          bcc,
          asOf,
        }),
      });
      setMessage(
        `Email sent to ${d.entry.toAddr} with the aging report as of ${fmtDmy(
          d.entry.asOf
        )} attached.`
      );
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Send failed");
      await refresh(); // failed attempts are also logged
    } finally {
      setSending(false);
    }
  }

  const selectedTemplate =
    templateId === "" ? null : templates.find((t) => t.id === templateId);

  return (
    <div className="space-y-5">
      {(message || error) && (
        <div
          className={`dash-card card p-4 text-sm ${
            error
              ? "border-red-100 bg-red-50/80 text-red-800"
              : "border-emerald-100 bg-emerald-50/80 text-emerald-800"
          }`}
        >
          {error ?? message}
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-2">
        {/* Create template */}
        <section className="dash-card card space-y-3 p-6">
          <div className="flex items-center gap-2">
            {editingId ? (
              <Pencil size={18} className="text-solar-600" />
            ) : (
              <Plus size={18} className="text-solar-600" />
            )}
            <h2 className="text-sm font-bold text-daylight-700">
              {editingId ? "Edit email template" : "Create email template"}
            </h2>
          </div>
          <input
            placeholder="Template name (e.g. Monthly Aging Report)"
            value={tplName}
            onChange={(e) => setTplName(e.target.value)}
            className="w-full rounded-lg border border-solar-200 px-3 py-2 text-xs outline-none focus:border-solar-400"
          />
          <input
            placeholder="Subject — use {{asOf}} for the report date"
            value={tplSubject}
            onChange={(e) => setTplSubject(e.target.value)}
            className="w-full rounded-lg border border-solar-200 px-3 py-2 text-xs outline-none focus:border-solar-400"
          />
          <EmailChipsInput
            placeholder="Default To — type an email & press Enter (optional)"
            value={tplTo}
            onChange={setTplTo}
          />
          <div className="grid grid-cols-2 gap-2">
            <EmailChipsInput
              placeholder="Default CC (optional)"
              value={tplCc}
              onChange={setTplCc}
            />
            <EmailChipsInput
              placeholder="Default BCC (optional)"
              value={tplBcc}
              onChange={setTplBcc}
            />
          </div>
          <textarea
            placeholder={
              "Email body — use {{asOf}} for the report date.\n\nDear Sir/Madam,\n\nPlease find attached the Customer Aging Report as of {{asOf}}.\n\nRegards,\nFourth Partner Energy"
            }
            value={tplBody}
            onChange={(e) => setTplBody(e.target.value)}
            rows={6}
            className="w-full rounded-lg border border-solar-200 px-3 py-2 text-xs outline-none focus:border-solar-400"
          />
          <div className="flex items-center gap-2">
            <button
              onClick={saveTemplate}
              disabled={savingTpl || !tplName || !tplSubject || !tplBody}
              className="flex items-center gap-1.5 rounded-lg bg-solar-500 px-4 py-2 text-xs font-semibold text-white hover:bg-solar-600 disabled:opacity-50"
            >
              {savingTpl ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <FileText size={13} />
              )}
              {editingId ? "Update template" : "Save template"}
            </button>
            {editingId && (
              <button
                onClick={resetEditor}
                disabled={savingTpl}
                className="flex items-center gap-1.5 rounded-lg border border-solar-200 px-3 py-2 text-xs text-stone-600 hover:bg-solar-50 disabled:opacity-50"
              >
                <X size={13} />
                Cancel
              </button>
            )}
          </div>
          {templates.length > 0 && (
            <ul className="space-y-1 pt-2">
              {templates.map((t) => (
                <li
                  key={t.id}
                  className={`flex items-center justify-between rounded-lg border px-3 py-1.5 text-xs ${
                    editingId === t.id
                      ? "border-solar-300 bg-solar-50"
                      : "border-solar-100"
                  }`}
                >
                  <span className="font-medium text-daylight-700">
                    {t.name}
                  </span>
                  <span className="flex items-center gap-2">
                    <button
                      onClick={() => startEdit(t)}
                      className="text-stone-400 hover:text-solar-700"
                      title="Edit template"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      onClick={() => removeTemplate(t.id)}
                      className="text-stone-400 hover:text-red-600"
                      title="Delete template"
                    >
                      <Trash2 size={13} />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Compose & send */}
        <section className="dash-card card space-y-3 p-6">
          <div className="flex items-center gap-2">
            <Send size={18} className="text-solar-600" />
            <h2 className="text-sm font-bold text-daylight-700">
              Send aging report
            </h2>
          </div>
          <select
            value={templateId}
            onChange={(e) => {
              const id = e.target.value === "" ? "" : Number(e.target.value);
              setTemplateId(id);
              // Prefill recipients from the template's defaults (editable below).
              const t = id === "" ? null : templates.find((x) => x.id === id);
              if (t?.toAddr) setTo(t.toAddr);
              setCc(t?.cc ?? "");
              setBcc(t?.bcc ?? "");
            }}
            className="w-full rounded-lg border border-solar-200 bg-white px-3 py-2 text-xs outline-none focus:border-solar-400"
          >
            <option value="">Select a template…</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          {selectedTemplate && (
            <p className="rounded-lg bg-solar-50 px-3 py-2 text-[11px] text-stone-500">
              <span className="font-semibold">Subject:</span>{" "}
              {selectedTemplate.subject}
            </p>
          )}
          <EmailChipsInput
            placeholder="To — type an email & press Enter"
            value={to}
            onChange={setTo}
          />
          <div className="grid grid-cols-2 gap-2">
            <EmailChipsInput placeholder="CC" value={cc} onChange={setCc} />
            <EmailChipsInput placeholder="BCC" value={bcc} onChange={setBcc} />
          </div>
          <label className="block text-[11px] font-semibold text-stone-500">
            Aging Report as of
            <input
              type="date"
              value={asOf}
              onChange={(e) => setAsOf(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-solar-200 px-3 py-2 text-xs font-normal outline-none focus:border-solar-400"
            />
          </label>
          <button
            onClick={send}
            disabled={sending || !to || !asOf || templateId === ""}
            className="flex items-center gap-1.5 rounded-lg bg-solar-500 px-4 py-2 text-xs font-semibold text-white hover:bg-solar-600 disabled:opacity-50"
          >
            {sending ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <Send size={13} />
            )}
            {sending ? "Generating PDF & sending…" : "Send with PDF attached"}
          </button>
        </section>
      </div>

      {/* History */}
      <section className="dash-card card space-y-4 p-6">
        <div className="flex items-center gap-2">
          <History size={18} className="text-solar-600" />
          <h2 className="text-sm font-bold text-daylight-700">
            Email history
          </h2>
        </div>
        {history.length === 0 ? (
          <p className="text-xs text-stone-400">No emails sent yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-solar-100 text-[10px] uppercase tracking-wide text-stone-400">
                  <th className="py-2 pr-4">Sent</th>
                  <th className="py-2 pr-4">Template</th>
                  <th className="py-2 pr-4">To</th>
                  <th className="py-2 pr-4">CC</th>
                  <th className="py-2 pr-4">Report as of</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">By</th>
                  <th className="py-2">PDF</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id} className="border-b border-solar-50">
                    <td className="py-2.5 pr-4 text-stone-500">
                      {fmtDateTime(h.sentAt)}
                    </td>
                    <td className="py-2.5 pr-4">{h.templateName ?? "—"}</td>
                    <td className="py-2.5 pr-4 text-stone-500">{h.toAddr}</td>
                    <td className="py-2.5 pr-4 text-stone-500">
                      {h.cc ?? "—"}
                    </td>
                    <td className="py-2.5 pr-4 font-semibold text-daylight-700">
                      {fmtDmy(h.asOf)}
                    </td>
                    <td className="py-2.5 pr-4">
                      {h.status === "sent" ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          Sent
                        </span>
                      ) : (
                        <span
                          className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700"
                          title={h.error ?? undefined}
                        >
                          Failed
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-4 text-stone-500">{h.sentBy}</td>
                    <td className="py-2.5">
                      {h.pdfFile ? (
                        <a
                          href={`/api/admin/email/pdf/${h.id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-solar-200 px-2 py-1 text-[11px] text-solar-800 hover:bg-solar-50"
                        >
                          <Download size={11} /> PDF
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
