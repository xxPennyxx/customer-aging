"use client";

import { useEffect, useState } from "react";
import {
  Crown,
  Download,
  FileText,
  History,
  Loader2,
  Mail,
  Plus,
  Send,
  Shield,
  Trash2,
  Users,
} from "lucide-react";

/* ---------------------------------- Types --------------------------------- */

interface AppUser {
  email: string;
  name: string;
  role: "superadmin" | "admin" | "user";
  firstLogin: string;
  lastLogin: string;
  loginCount: number;
}

interface EmailTemplate {
  id: number;
  name: string;
  subject: string;
  body: string;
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

export default function AdminPage({ currentEmail }: Props) {
  const [tab, setTab] = useState<"users" | "email">("users");

  return (
    <div className="space-y-5">
      <div className="flex gap-1 rounded-xl border border-solar-200 bg-white p-1 text-xs font-semibold shadow-sm w-fit">
        <button
          onClick={() => setTab("users")}
          className={`flex items-center gap-1.5 rounded-lg px-4 py-2 transition ${
            tab === "users"
              ? "bg-solar-500 text-white"
              : "text-stone-500 hover:bg-solar-50"
          }`}
        >
          <Users size={14} /> Users
        </button>
        <button
          onClick={() => setTab("email")}
          className={`flex items-center gap-1.5 rounded-lg px-4 py-2 transition ${
            tab === "email"
              ? "bg-solar-500 text-white"
              : "text-stone-500 hover:bg-solar-50"
          }`}
        >
          <Mail size={14} /> Email
        </button>
      </div>

      {tab === "users" ? (
        <UsersTab currentEmail={currentEmail} />
      ) : (
        <EmailTab />
      )}
    </div>
  );
}

/* -------------------------------- Users tab ------------------------------- */

function UsersTab({ currentEmail }: { currentEmail: string }) {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.email} className="border-b border-solar-50">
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
                {u.role === "superadmin" || u.email === currentEmail ? (
                  <RoleBadge role={u.role} />
                ) : (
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
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-[11px] text-stone-400">
        New sign-ins are given the User role automatically. The super admin
        role is fixed and cannot be changed.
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
  const [tplName, setTplName] = useState("");
  const [tplSubject, setTplSubject] = useState("");
  const [tplBody, setTplBody] = useState("");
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
            name: tplName,
            subject: tplSubject,
            body: tplBody,
          }),
        }
      );
      setTemplates(d.templates);
      setMessage(`Template "${tplName}" saved.`);
      setTplName("");
      setTplSubject("");
      setTplBody("");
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
            <Plus size={18} className="text-solar-600" />
            <h2 className="text-sm font-bold text-daylight-700">
              Create email template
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
          <textarea
            placeholder={
              "Email body — use {{asOf}} for the report date.\n\nDear Sir/Madam,\n\nPlease find attached the Customer Aging Report as of {{asOf}}.\n\nRegards,\nFourth Partner Energy"
            }
            value={tplBody}
            onChange={(e) => setTplBody(e.target.value)}
            rows={6}
            className="w-full rounded-lg border border-solar-200 px-3 py-2 text-xs outline-none focus:border-solar-400"
          />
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
            Save template
          </button>
          {templates.length > 0 && (
            <ul className="space-y-1 pt-2">
              {templates.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center justify-between rounded-lg border border-solar-100 px-3 py-1.5 text-xs"
                >
                  <span className="font-medium text-daylight-700">
                    {t.name}
                  </span>
                  <button
                    onClick={() => removeTemplate(t.id)}
                    className="text-stone-400 hover:text-red-600"
                    title="Delete template"
                  >
                    <Trash2 size={13} />
                  </button>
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
            onChange={(e) =>
              setTemplateId(e.target.value === "" ? "" : Number(e.target.value))
            }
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
          <input
            placeholder="To (comma-separated)"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="w-full rounded-lg border border-solar-200 px-3 py-2 text-xs outline-none focus:border-solar-400"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              placeholder="CC"
              value={cc}
              onChange={(e) => setCc(e.target.value)}
              className="w-full rounded-lg border border-solar-200 px-3 py-2 text-xs outline-none focus:border-solar-400"
            />
            <input
              placeholder="BCC"
              value={bcc}
              onChange={(e) => setBcc(e.target.value)}
              className="w-full rounded-lg border border-solar-200 px-3 py-2 text-xs outline-none focus:border-solar-400"
            />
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
