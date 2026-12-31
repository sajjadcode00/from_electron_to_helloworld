<div align="center">

<img src="./public/logos/ieee-asmu.jpg" alt="IEEE Student Branch ASMU Logo" height="68" />
&nbsp;&nbsp;&nbsp;
<img src="./public/logos/asmu-cultural.jpg" alt="ASMU Cultural and Social Affairs Logo" height="68" />

# From Electron to Hello World

*از الکترون تا Hello World*

An interactive, competitive 8-stage journey from Ohm's law to running `HELLO WORLD` on an 8-bit CPU.

**IEEE Student Branch — Azarbaijan Shahid Madani University** (`@IEEE_ASMU`)  
in collaboration with **Cultural & Social Affairs of Azarbaijan Shahid Madani University**

`React` · `TypeScript` · `Vite` · `Node.js` · `SQLite`

```text
Electron → LED & Ohm's Law → Transistor → NAND Gates → Binary Adder → Memory → 8-Bit ALU → Mini CPU → "HELLO WORLD"
```

</div>

---

## About the Project

- **Deterministic Simulation Engine:** Pure TypeScript electrical, logic, ALU, assembler, and CPU models shared across both browser labs and server-side verification (`src/engine/`).
- **Auth & Guest Access:** Stage 1 is open to guests; Stages 2–8 unlock with **Google Sign-In** (OAuth 2.0 + PKCE, optional nickname onboarding, and 48-hour `HttpOnly` sessions).
- **Competitive Scoring & Rivalry:** Server-verified scoring (hints/mistakes penalties + zero-hint/Code Golf bonuses) with an EE vs. CE faculty leaderboard and major/entry-year filters.
- **Completion Card & Admin Console:** Generates a local `1080×1350` PNG certificate with a QR code, plus a dedicated role-isolated Admin Console (`overview`, `users`, `competition control`, `audit logs`, and `BOM CSV` export).

| Stage | Title | Core Concept |
| :---: | --- | --- |
| `01` | Voltage, Resistance, Switch & LED | Ohm's law, safe LED current window (`10–15 mA`) |
| `02` | Transistor as an Electrical Switch | Low-side NMOS switching & hardware `NOT` inverter |
| `03` | Logic Gates & NAND Universality | Building `NOT`, `AND`, `OR` strictly from `NAND` gates |
| `04` | Half Adder, Full Adder & 4-Bit Ripple Carry | Carry propagation & 4-bit binary addition puzzles |
| `05` | SR Latch, D Flip-Flop & 8-Bit Register | Forbidden `S=R=1` state, rising-edge clocking, `WE=0` retention |
| `06` | 8-Bit Arithmetic Logic Unit | Arithmetic/bitwise ops, `ZERO` & `CARRY/BORROW` flags |
| `07` | 8-Bit CPU Datapath & Control Cycle | `FETCH → DECODE → EXECUTE` cycle & RAM patching |
| `08` | Assembly Loops, ASCII & HELLO WORLD | Fixing pointer loops, ASCII output & Code Golf |

> **Educational Model Note:** Stages 1–2 (piecewise-linear LED, ideal NMOS switch) and Stage 7's educational Harvard ISA use simplified behavioral models for clarity.

---

## Getting Started (Windows & Linux)

### Prerequisites

- **Node.js `>= 22.18`** (`24 LTS` or `26` recommended — provides built-in `node:sqlite` and native TypeScript execution)
- **`npm`** and **`Git`**
- *No separate database service required:* SQLite runs as an embedded local file via Node's `node:sqlite`.

### 1. Clone & Install

```bash
git clone https://github.com/sajjadcode00/from_electron_to_helloworld.git
cd from_electron_to_helloworld
npm install
```

### 2. Environment Setup

Create `.env` in the **repository root** (loaded directly by `server/src/config.ts` and `admin:seed`):

```powershell
# Windows (PowerShell)
Copy-Item .env.example .env
```

```bash
# Linux (Bash)
cp .env.example .env
```

Minimum values to check or fill in `.env` for local runs:

```env
PORT=3001
NODE_ENV=development
DATABASE_PATH=./server/data/app.db
CORS_ORIGIN=http://localhost:5173
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=http://localhost:5173/api/auth/google/callback
APP_PUBLIC_URL=http://localhost:5173
ENABLE_ADMIN_PASSWORD_LOGIN=true
ADMIN_EMAIL=admin@gmail.com
ADMIN_PASSWORD=change-this-password
```

### 3. Seed Admin Account

```bash
npm run admin:seed
```

> The admin account is strictly a management role (analytics, user recovery, competition state, CSV export) and cannot play or appear on the leaderboard. Set `ENABLE_ADMIN_PASSWORD_LOGIN=false` in production after `ADMIN_EMAIL` logs in via Google.

### 4. Run Backend + Frontend (2 Terminals)

Both processes must run together — running Vite alone leaves login and submissions disconnected.

```powershell
# Windows PowerShell — Terminal 1 (Backend API on :3001)
npm run server:dev

# Windows PowerShell — Terminal 2 (Frontend Vite on :5173, proxies /api -> :3001)
npm run dev
```

```bash
# Linux Bash — Terminal 1 (Backend API on :3001)
npm run server:dev

# Linux Bash — Terminal 2 (Frontend Vite on :5173, proxies /api -> :3001)
npm run dev
```

### 5. Verify & Mobile LAN Preview

- Backend health check: `http://localhost:3001/api/health` (or via Vite proxy: `http://localhost:5173/api/health`)
- Mobile preview on local Wi-Fi: run `npm run dev -- --host` (allow port `5173` in Windows Defender Firewall or `ufw` on Linux, or test over a phone hotspot if campus Wi-Fi isolates clients).

---

## Quick Reference

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite frontend dev server (`:5173`) |
| `npm run server:dev` | Start Express + SQLite backend in watch mode (`:3001`) |
| `npm run admin:seed` | Create/promote admin account from `.env` |
| `npm run test` | Run all Vitest suites (simulation engine + API) |
| `npm run server:test` | Run backend API & SQLite integration tests |
| `npm run typecheck` | Type-check frontend, Vite config, and server TypeScript |
| `npm run lint` | Run `oxlint` across workspace files |
| `npm run build` | Build static frontend into `dist/` |
| `npm run server:build` | Compile backend TypeScript into `dist-server/` |
| `npm run server:start` | Run compiled production backend (`dist-server/server/src/index.js`) |
| `npm run preview` | Preview production `dist/` bundle locally |

### Production Build

Set frontend build-time variables (`VITE_APP_URL`, `VITE_API_BASE_URL`) before running `npm run build`, and compile the backend with `npm run server:build` (`npm run server:start`). Serve `dist/` over HTTPS, reverse-proxy `/api` to the Node server (`NODE_ENV=production` enables `Secure` cookies and `TRUST_PROXY=true` behind Nginx/Caddy), and keep `.env` and `server/data/` excluded from Git.

---

## Ownership & Credits

Owned and maintained by the **IEEE Student Branch — Azarbaijan Shahid Madani University (`@IEEE_ASMU`)** in partnership with the **Cultural & Social Affairs of Azarbaijan Shahid Madani University**.  
Educational simulator project for Electrical & Computer Engineering students.
