# Thimble Atelier Suite

A local full-stack tailoring receipts and billing workspace. Frontend: React + Vite. Backend: Express API + SQLite. Authentication uses bcrypt password hashes and expiring signed bearer tokens.

## Run locally

```sh
npm install
npm run dev
```

Open http://localhost:5173. The first run presents owner account setup. Create one account with a unique password (10+ characters). Receipts and settings are saved in `tailer.sqlite` in the project directory.

To run the production build locally:

```sh
npm run build
npm start
```

The production server serves `dist` and API on the same port (default 3001).

## Configuration

Copy `.env.example` to `.env` and set `JWT_SECRET` to a long random value and `DB_FILE` to a persistent database path. The app reads environment variables supplied by the process; it does not load `.env` automatically, so use your deployment platform's environment configuration or a dotenv runner.

## API

- `GET /api/health`
- `GET /api/auth/status`
- `POST /api/auth/setup` (available only until the first account exists)
- `POST /api/auth/login`
- `GET /api/auth/me` (bearer token)
- `GET/POST /api/receipts` (bearer token)
- `POST /api/receipts/:number/payments` (bearer token)
- `GET/PUT /api/settings` (bearer token)

Each account's records are scoped by its user ID. Passwords are stored as bcrypt hashes. Tokens expire after 12 hours. Back up the SQLite database file; it contains customer information and must be protected accordingly.

## Tax and QR status

The QR code currently carries the five-field Base64 TLV structure documented for ZATCA phase-one simplified invoices. This is not a tax authority integration or certification. The app targets an AED/Dubai workspace; confirm the applicable UAE invoicing rules and connect to the relevant UAE tax systems before using it as a compliant tax invoicing product. ZATCA/FATOORA is Saudi Arabia's authority/platform and phase-two requirements include integration and additional controls.


## Render deployment settings

Create a **Node Web Service** connected to this repository. Use:

- Build command: `npm ci && npm run build`
- Start command: `npm start`
- Health check path: `/api/health`

Add a persistent disk mounted at `/var/data`, then set these environment variables:

| Variable | Value |
| --- | --- |
| `JWT_SECRET` | A private random secret, for example generated with `openssl rand -hex 32` |
| `DB_FILE` | `/var/data/tailer.sqlite` |
| `DEMO_EMAIL` | `demo@nooratelier.ae` |
| `DEMO_PASSWORD` | `DemoTailor2026!` |

Render supplies `PORT` automatically. The demo account and three sample invoices are seeded at startup and isolated from owner accounts. Sign in using the demo credentials above. The app also offers owner account setup; demo data and customer information are not shared between accounts. Use a paid Render web service for its persistent disk; without the disk, SQLite data can be lost on restart or deploy.


### Temporary Render demo mode

To run a quick demo without a persistent disk, remove the `DB_FILE` environment variable in Render. The app then uses an SQLite file in its app directory. If an inaccessible `DB_FILE` path remains configured, startup falls back to the app-local file and logs a warning. This filesystem is ephemeral: accounts and invoices can disappear on restart or deploy. Keep `DEMO_EMAIL` and `DEMO_PASSWORD` set to create the demo login and sample invoices.
