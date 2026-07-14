# FPEL Customer Aging Dashboard

Receivables aging dashboard for Fourth Partner Energy. Queries `CustAgingStaging` on the POWERBI SQL Server and renders KPIs, a pie chart (outstanding by aging bucket), a stacked bar chart (top 10 customers), and a sortable detail table.

## Stack

Next.js 16 (App Router, Turbopack) · React 19 · Tailwind CSS 3 ("Solar Daylight" theme) · @react-three/fiber + drei (login 3D scene) · GSAP + @gsap/react (animations) · @azure/msal-browser (Microsoft SSO) · HMAC-signed session cookie · better-sqlite3 (access audit store) · mssql · Recharts · lucide-react.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
```

`.env.local` ships preconfigured with the POWERBI database connection and `AUTH_DISABLED=true` (dev sign-in with any @fourthpartner.co email). See `.env.example` for all settings.

## Enable Microsoft SSO

1. Azure Portal → Entra ID → App registrations → New registration.
2. Add a **Single-page application** redirect URI: `http://localhost:3000/login` (and your production URL).
3. Copy the Application (client) ID and Directory (tenant) ID into `.env.local`:

```
NEXT_PUBLIC_MICROSOFT_CLIENT_ID=...
NEXT_PUBLIC_MICROSOFT_TENANT_ID=...
AUTH_DISABLED=false
```

The server verifies the ID token signature (Microsoft JWKS), issuer, audience, and that the account is `@fourthpartner.co`, then issues an HMAC-signed httpOnly cookie (8 h default). Every granted sign-in is recorded in `data/access.db` (better-sqlite3).

## Security notes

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
