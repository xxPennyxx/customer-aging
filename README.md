# FPEL Customer Aging Dashboard

Receivables aging dashboard for **Fourth Partner Energy (FPEL)**. It reads
customer aging data pulled from the `CustAgingStaging` table on the POWERBI
SQL Server, stores it as dated snapshots in a local database, and renders
KPIs, charts, sortable report tables, an SPV ↔ park reference view, and
Microsoft-Graph report emails — behind Microsoft SSO restricted to
`@fourthpartner.co` accounts.

---

## Contents

- [What the app does](#what-the-app-does)
- [Pages](#pages)
- [Stack](#stack)
- [Run it](#run-it)
- [Enable Microsoft SSO](#enable-microsoft-sso)
- [Administration, roles & report emails](#administration-roles--report-emails)
- [Data flow & storage](#data-flow--storage)
- [Data model](#data-model)
- [Example SQL queries](#example-sql-queries)
- [API routes](#api-routes)
- [Security notes](#security-notes)
- [Production](#production)

---

## What the app does

- Pulls the full customer aging dataset from the POWERBI SQL Server
  (BYOD staging tables) and stores it locally as **dated snapshots** in
  `data/agingapp.db`. The reporting UI always reads from this local store,
  never live — so the dashboard is fast and can show aging **as of** any
  stored past date.
- Presents the aging position across six buckets (Current / Not Due, 0–30,
  31–60, 61–90, 91–180, 180+) with KPIs, a pie chart, a stacked bar chart,
  and multiple cross-tab report tables.
- Lets admins trigger the monthly data update (choosing the as-of date),
  delete stored snapshots, manage user roles, and email the aging report
  (PDF attached) via Microsoft Graph.
- Shows the **SPV ↔ park** reference mapping read live from
  `FPELSPVParkRelationshipStaging`.
- All monetary values use Indian conventions (₹, lakh/crore grouping);
  dates display as DD-MM-YYYY.

## Pages

Ordered as they appear in the sidebar:

1. **Interval Summary** — aging interval cross-tab.
2. **Aging Summary** — sortable customer-level aging detail table.
3. **Top 10 Aging Customers** — stacked bar chart of the largest balances.
4. **Park Wise Summary** — collapsible park groups with customer rows,
   using the park name resolved from `FPELSPVParkRelationshipStaging`.
5. **Customer Wise Aging Legal Entity** — customer aging by legal entity.
6. **SPV Park Relationship** — the SPV (legal entity) ↔ solar park mapping
   table, read live from `FPELSPVParkRelationshipStaging` (searchable by
   code, entity name, or park name). Independent of the aging snapshots.
7. **Profile** — per-browser appearance settings (light/dark + colour
   themes).
8. **Administration** *(admins only)* — Users, Email, and Data tabs.

Report pages 1–5 share an "Aging as of (Month)" selector and Entity Code /
Entity Name / Customer / Park Name slicers. The SPV Park Relationship,
Profile, and Administration pages are utility pages without those filters.

## Stack

Next.js 16 (App Router, Turbopack) · React 19 · Tailwind CSS 3 ("Solar
Daylight" theme) · @react-three/fiber + drei (login 3D scene) · GSAP +
@gsap/react (animations) · Microsoft SSO via server-side OAuth
authorization-code flow (confidential client, no MSAL in the browser) ·
HMAC-signed session cookie · better-sqlite3 (local snapshot + audit store) ·
mssql (POWERBI SQL Server) · Recharts · lucide-react.

## Run it

```bash
npm install
npm run dev      # http://localhost:5001
```

`.env.local` ships preconfigured with the POWERBI database connection and
`AUTH_DISABLED=true` (dev sign-in with any `@fourthpartner.co` email).
See `.env.example` for all settings.

## Enable Microsoft SSO

1. Azure Portal → Entra ID → App registrations → New registration.
2. Add a **Web** redirect URI: `http://localhost:5001/api/auth/callback`
   (and `https://<your-prod-host>/api/auth/callback` for production). No SPA
   platform entry is needed.
3. Certificates & secrets → **New client secret** — copy the value
   immediately.
4. Copy the IDs and secret into `.env.local`:

```
NEXT_PUBLIC_MICROSOFT_CLIENT_ID=...
NEXT_PUBLIC_MICROSOFT_TENANT_ID=...
MICROSOFT_CLIENT_SECRET=...
MICROSOFT_REDIRECT_URI=http://localhost:5001/api/auth/callback
AUTH_DISABLED=false
```

Flow: the login button redirects to `/api/auth/login`, which sends the
browser to Microsoft with a state/nonce cookie. Microsoft redirects back to
`/api/auth/callback`, where the server exchanges the code (using the client
secret), verifies the ID token (Microsoft JWKS signature, issuer, audience,
nonce) and that the account is `@fourthpartner.co`, then issues an
HMAC-signed httpOnly cookie (8 h default). Every granted sign-in is recorded
in `data/access.db` (better-sqlite3).

## Administration, roles & report emails

The **Administration** menu is visible to admins only and has three tabs:

- **Users** — every sign-in is registered in agingappDB with the **User**
  role by default. The super admin is `ai@fourthpartner.co` (override with
  `SUPER_ADMIN_EMAIL`). The super admin can promote/demote anyone between
  Admin and User and (de)activate any account; admins can promote Users and
  (de)activate Users only. Nobody can change their own role or deactivate
  their own account, and the super admin can't be touched.
- **Email** — create/edit reusable email templates (with `{{asOf}}`
  placeholders for the report date) and send the aging report with the
  generated PDF attached. Sends are via Microsoft Graph from
  `MAIL_SENDER_UPN` (default `ai@fourthpartner.co`). All sends and failures
  are logged with a downloadable PDF under `data/reports/`.
- **Data** — the monthly POWERBI update and the stored-snapshot manager:
  - **Update data now** — choose an **as-of date** and pull the full aging
    dataset from POWERBI, storing it under that date (replacing any existing
    data for the same date). Run on the last date of each month.
  - **Stored snapshots** — list of stored snapshots (as-of date, row count,
    last updated) with **View this date** (make it the app-wide display
    month) and **Delete** (permanently remove that snapshot's data).

Display names are fetched from Microsoft Graph at login (falls back to the
ID-token name).

Required Graph **application permissions** on the app registration (grant
admin consent in Entra ID): `User.Read.All` (name lookup) and `Mail.Send`
(report emails). Consider an application access policy scoping `Mail.Send`
to the sender mailbox only.

```
SUPER_ADMIN_EMAIL=ai@fourthpartner.co
MAIL_SENDER_UPN=ai@fourthpartner.co
```

## Data flow & storage

```
POWERBI SQL Server (BYOD)                 Local app database (SQLite)
┌─────────────────────────────┐           ┌──────────────────────────────┐
│ CustAgingStaging            │  sync →    │ data/agingapp.db             │
│ FPELSPVParkRelationshipStg. │  (POST     │  · snapshots (as_of, …)      │
│                             │  /api/     │  · aging_rows (per as_of)    │
│                             │  aging/    │  · settings (display months) │
│                             │  sync)     └──────────────────────────────┘
└─────────────────────────────┘           ┌───────────────────────────────┐
        ▲  live read                       │ data/access.db (sign-in audit)│
        │  (SPV Park Relationship page      └───────────────────────────────┘
        │   → GET /api/parks)
```

- **Aging data** is snapshot-based: pulled on demand into `agingapp.db` and
  served from there. Re-syncing the same as-of date replaces that date's
  rows; older dates are retained so the app can show aging as of a past date.
- **SPV ↔ park relationships** are read **live** from POWERBI on each visit
  to the SPV Park Relationship page (small reference data, not snapshotted).
- **Sign-in audit** lives in `access.db`; **report-email PDFs** are written
  to `data/reports/`.

## Data model

`CustAgingStaging` columns used by the app (the entity-name column is
auto-detected because it varies by environment):

| Source column          | Meaning                         | App field   |
|------------------------|---------------------------------|-------------|
| `DATAAREAID`           | Legal entity / company code     | `company`   |
| `CUSTACCOUNT`          | Customer account code           | `account`   |
| `CustName`             | Customer name                   | `name`      |
| *(entity name col)*    | Legal entity name (varies)      | `entityName`|
| `sumofamountduemst`    | Balance as on date              | `balance`   |
| `AGINGPERIOD1`         | Not Due / Current               | `notDue`    |
| `AGINGPERIOD2`         | 0–30 days                       | `b0_30`     |
| `AGINGPERIOD3`         | 31–60 days                      | `b31_60`    |
| `AGINGPERIOD4`         | 61–90 days                      | `b61_90`    |
| `AGINGPERIOD5`         | 91–180 days                     | `b91_180`   |
| `AGINGPERIOD6`         | 180+ days                       | `b180p`     |
| `AGINGDATE`            | Aging position date             | *(as-of)*   |

`FPELSPVParkRelationshipStaging` columns used: `LEGALENTITYCODE`,
`LEGALENTITYName`, `DESCRIPTION` (park name), `EXECUTIONID` (batch id — the
app keeps the latest batch per legal entity code).

> The park name is joined to aging rows on
> `FPELSPVParkRelationshipStaging.LEGALENTITYCODE = CustAgingStaging.DATAAREAID`
> (trimmed, case-insensitive), using the latest `EXECUTIONID` per code.

## Example SQL queries

These run against the POWERBI SQL Server and mirror what the app issues.

**Aging as of a specific date** (the core query, filtered by `AGINGDATE`):

```sql
SELECT DATAAREAID, CUSTACCOUNT,
       CustName,
       sumofamountduemst [BalAsondate], AGINGPERIOD1 [NotDue],
       AGINGPERIOD2 [0-30], AGINGPERIOD3 [31-60],
       AGINGPERIOD4 [61-90], AGINGPERIOD5 [91-180], AGINGPERIOD6 [180+],
       AGINGDATE
FROM CustAgingStaging
WHERE AGINGDATE = '2026-06-30'
ORDER BY 1, 2;
```
```sql
Select DATAAREAID [LegalentityCode],
FPELSPVParkRelationshipStaging.LEGALENTITYNAME [LEGALENTITYNAME],
FPELSPVParkRelationshipStaging.DESCRIPTION [Parkname], CUSTACCOUNT ,
CustName,
sumofamountduemst[BalAsondate],AGINGPERIOD1  [NotDue],
AGINGPERIOD2 [0-30], AGINGPERIOD3 [31-60],
AGINGPERIOD4 [61-90],AGINGPERIOD5  [91-180],AGINGPERIOD6 [180+],AGINGDATE  from CustAgingStaging
inner join FPELSPVParkRelationshipStaging on FPELSPVParkRelationshipStaging.LEGALENTITYCODE=CustAgingStaging.DATAAREAID 
where AGINGDATE='2026-06-30' order by 1,2
```
**Aging with park name joined in** (what `fetchAging()` runs — latest park
batch per legal entity code):

```sql
SELECT a.DATAAREAID, a.CUSTACCOUNT, a.CustName,
       p.DESCRIPTION AS [ParkName],
       a.sumofamountduemst [BalAsondate], a.AGINGPERIOD1 [NotDue],
       a.AGINGPERIOD2 [0-30], a.AGINGPERIOD3 [31-60],
       a.AGINGPERIOD4 [61-90], a.AGINGPERIOD5 [91-180], a.AGINGPERIOD6 [180+]
FROM CustAgingStaging a
LEFT JOIN (
    SELECT LEGALENTITYCODE, DESCRIPTION,
           ROW_NUMBER() OVER (PARTITION BY LEGALENTITYCODE
                              ORDER BY EXECUTIONID DESC) AS rn
    FROM FPELSPVParkRelationshipStaging
) p ON p.rn = 1
   AND UPPER(LTRIM(RTRIM(p.LEGALENTITYCODE))) =
       UPPER(LTRIM(RTRIM(a.DATAAREAID)))
ORDER BY 1, 2;
```

**SPV ↔ park relationship** (the SPV Park Relationship page):

```sql
SELECT LEGALENTITYCODE, LEGALENTITYName, DESCRIPTION [Parkname]
FROM FPELSPVParkRelationshipStaging
ORDER BY LEGALENTITYCODE;
```

**SPV ↔ park — latest batch only** (what the app actually returns, to avoid
duplicate rows across execution batches):

```sql
SELECT LEGALENTITYCODE, LEGALENTITYName, [Parkname]
FROM (
    SELECT LEGALENTITYCODE, LEGALENTITYName, DESCRIPTION AS [Parkname],
           ROW_NUMBER() OVER (PARTITION BY LEGALENTITYCODE
                              ORDER BY EXECUTIONID DESC) AS rn
    FROM FPELSPVParkRelationshipStaging
) t
WHERE t.rn = 1
ORDER BY LEGALENTITYCODE;
```

**Distinct parks:**

```sql
SELECT DISTINCT DESCRIPTION AS [Parkname]
FROM FPELSPVParkRelationshipStaging
WHERE DESCRIPTION IS NOT NULL
ORDER BY [Parkname];
```

**Park-wise outstanding as of a date** (aging totals rolled up by park):

```sql
SELECT p.DESCRIPTION AS [Parkname],
       SUM(a.AGINGPERIOD1) [NotDue],
       SUM(a.AGINGPERIOD2) [0-30], SUM(a.AGINGPERIOD3) [31-60],
       SUM(a.AGINGPERIOD4) [61-90], SUM(a.AGINGPERIOD5) [91-180],
       SUM(a.AGINGPERIOD6) [180+],
       SUM(a.sumofamountduemst) [Total]
FROM CustAgingStaging a
LEFT JOIN (
    SELECT LEGALENTITYCODE, DESCRIPTION,
           ROW_NUMBER() OVER (PARTITION BY LEGALENTITYCODE
                              ORDER BY EXECUTIONID DESC) AS rn
    FROM FPELSPVParkRelationshipStaging
) p ON p.rn = 1
   AND UPPER(LTRIM(RTRIM(p.LEGALENTITYCODE))) =
       UPPER(LTRIM(RTRIM(a.DATAAREAID)))
WHERE a.AGINGDATE = '2026-06-30'
GROUP BY p.DESCRIPTION
ORDER BY [Total] DESC;
```

**Available aging dates** (which snapshots the source can provide):

```sql
SELECT DISTINCT AGINGDATE
FROM CustAgingStaging
ORDER BY AGINGDATE DESC;
```

## API routes

| Route                             | Method        | Auth    | Purpose                                    |
|-----------------------------------|---------------|---------|--------------------------------------------|
| `/api/aging`                      | GET           | Session | Aging rows from the local snapshot store   |
| `/api/aging/sync`                 | POST / DELETE | Admin   | Pull a snapshot (as-of date) / delete one  |
| `/api/aging/profile`              | GET / POST    | Session | Stored snapshots + selected display months |
| `/api/parks`                      | GET           | Session | SPV ↔ park mapping (live from POWERBI)      |
| `/api/me`                         | GET           | Session | Current user identity + role               |
| `/api/admin/users`                | GET / PATCH   | Admin   | List users, change role / active state     |
| `/api/admin/templates`            | GET/POST/DEL  | Admin   | Email templates                            |
| `/api/admin/email/send`           | POST          | Admin   | Send aging report email (PDF attached)     |
| `/api/admin/email/history`        | GET           | Admin   | Email send log                             |
| `/api/admin/email/pdf/[id]`       | GET           | Admin   | Download a logged report PDF               |
| `/api/auth/login\|callback\|logout` | GET         | —       | Microsoft SSO flow                         |

## Security notes

- `MICROSOFT_CLIENT_SECRET` is server-only. Never expose it with a
  `NEXT_PUBLIC_` prefix, and rotate it if it ever appears in client code or
  logs.
- Rotate `SECRET_KEY` before production; generate with
  `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
- DB credentials live in the `DATABASE_URL` connection string in
  `.env.local` (git-ignored). Consider a read-only SQL login and firewalling
  the SQL Server to app servers only — rotate the password if it has been
  shared in plaintext.
- Set `Encrypt=true` in `DATABASE_URL` if the SQL Server supports TLS, and
  `SESSION_COOKIE_SECURE=true` / `IS_PRODUCTION=true` behind HTTPS.

## Production

```bash
npm run build
npm start
```
