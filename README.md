# FPEL Customer Aging Dashboard

Receivables aging dashboard for Fourth Partner Energy. Queries `CustAgingStaging` on the POWERBI SQL Server and renders KPIs, a pie chart (outstanding by aging bucket), a stacked bar chart (top 10 customers), and a sortable detail table.

## Stack

Next.js 16 (App Router, Turbopack) · React 19 · Tailwind CSS 3 ("Solar Daylight" theme) · @react-three/fiber + drei (login 3D scene) · GSAP + @gsap/react (animations) · Microsoft SSO via server-side OAuth authorization-code flow (confidential client, no MSAL in the browser) · HMAC-signed session cookie · better-sqlite3 (access audit store) · mssql · Recharts · lucide-react.

## Run it

```bash
npm install
npm run dev      # http://localhost:5001
```

`.env.local` ships preconfigured with the POWERBI database connection and `AUTH_DISABLED=true` (dev sign-in with any @fourthpartner.co email). See `.env.example` for all settings.

## Enable Microsoft SSO

1. Azure Portal → Entra ID → App registrations → New registration.
2. Add a **Web** redirect URI: `http://localhost:5001/api/auth/callback` (and `https://<your-prod-host>/api/auth/callback` for production). No SPA platform entry is needed.
3. Certificates & secrets → **New client secret** — copy the value immediately.
4. Copy the IDs and secret into `.env.local`:

```
NEXT_PUBLIC_MICROSOFT_CLIENT_ID=...
NEXT_PUBLIC_MICROSOFT_TENANT_ID=...
MICROSOFT_CLIENT_SECRET=...
MICROSOFT_REDIRECT_URI=http://localhost:5001/api/auth/callback
AUTH_DISABLED=false
```

Flow: the login button redirects to `/api/auth/login`, which sends the browser to Microsoft with a state/nonce cookie. Microsoft redirects back to `/api/auth/callback`, where the server exchanges the code (using the client secret), verifies the ID token (Microsoft JWKS signature, issuer, audience, nonce) and that the account is `@fourthpartner.co`, then issues an HMAC-signed httpOnly cookie (8 h default). Every granted sign-in is recorded in `data/access.db` (better-sqlite3).

## Administration, roles & report emails

- Data flow: aging data is pulled from the POWERBI SQL Server (BYOD) and stored as dated snapshots in `data/agingapp.db` (agingappDB). The UI reads only from this store. Trigger the monthly update from **Profile → Update data now** on the last date of each month.
- Roles: every sign-in is registered in agingappDB with the **User** role by default. The super admin is `ai@fourthpartner.co` (override with `SUPER_ADMIN_EMAIL`). Admins see the **Administration** menu, where they can promote/demote users (Users tab) and send aging report emails (Email tab).
- Display names are fetched from Microsoft Graph at login (falls back to the ID-token name).
- Report emails are sent via Microsoft Graph from `MAIL_SENDER_UPN` (default `ai@fourthpartner.co`) with the report PDF attached; all sends (and failures) are logged with a downloadable PDF under `data/reports/`.
- Required Graph **application permissions** on the existing app registration (grant admin consent in Entra ID): `User.Read.All` (name lookup) and `Mail.Send` (report emails). Consider an application access policy scoping `Mail.Send` to the sender mailbox only.

```
SUPER_ADMIN_EMAIL=ai@fourthpartner.co
MAIL_SENDER_UPN=ai@fourthpartner.co
```

## Security notes

- `MICROSOFT_CLIENT_SECRET` is server-only. Never expose it with a `NEXT_PUBLIC_` prefix, and rotate it if it ever appears in client code or logs.
- Rotate `SECRET_KEY` before production; generate with
  `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
- DB credentials live in the `DATABASE_URL` connection string in `.env.local` (git-ignored). Consider a read-only SQL login and firewalling 52.172.139.167:1433 to app servers only — this password has been shared in plaintext and should ideally be rotated.
- Set `Encrypt=true` in `DATABASE_URL` if the SQL Server supports TLS, and `SESSION_COOKIE_SECURE=true` / `IS_PRODUCTION=true` behind HTTPS.

## Production

```bash
npm run build
npm start
```
# customer-aging
