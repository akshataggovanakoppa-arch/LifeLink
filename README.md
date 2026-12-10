<div align="center">

<img src="public/images/lifelink-seal.jpg" alt="LifeLink Blood Connect Institutional Seal" width="96" />

# LifeLink — Blood Connect

### Smart Blood Donor and Emergency Blood Availability Portal

**A full-stack healthcare coordination platform connecting voluntary blood donors, patients, hospitals, and licensed blood banks across India — built for both web and mobile deployment.**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18.3-61DAFB?style=for-the-badge&logo=react&logoColor=111)](https://react.dev/)
[![Express](https://img.shields.io/badge/Express-5.2-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![Prisma](https://img.shields.io/badge/Prisma_ORM-6.19-2D3748?style=for-the-badge&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Vitest](https://img.shields.io/badge/Vitest-31%2F31_Passing-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)](https://vitest.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-B91C1C?style=for-the-badge)](LICENSE)

[Features](#key-features) • [Architecture](#system-architecture) • [Quick Start](#local-development-setup) • [API Reference](#api-reference) • [Deployment](#deployment-render--postgresql) • [Mobile Roadmap](#mobile-app-conversion-capacitor) • [License](#license)

</div>

---

## Overview

**LifeLink — Blood Connect** coordinates emergency blood discovery, donor availability, hospital inventory management, verified donation certificates, and multilingual accessibility across a unified TypeScript architecture.

- **Web & Mobile Shared Core**: Validation schemas (`zod`), domain compatibility rules, and REST contracts live in `shared/` so the React web portal, Node/Express API, and upcoming Capacitor Android/iOS builds operate against the same source of truth.
- **Zero-Config Local DB + Production PostgreSQL Parity**: Runs locally out-of-the-box with Prisma + SQLite (`prisma/schema.prisma`) and includes a mirror PostgreSQL schema (`prisma/schema.postgres.prisma`) plus a `render.yaml` Blueprint for zero-friction cloud deployment.

> **Clinical Scope & Medical Boundary**: LifeLink is a blood availability coordination and donor discovery platform, not a medical service. All blood compatibility testing, infectious disease screening, crossmatching, and final transfusion release decisions must be completed by licensed blood-bank professionals. Voluntary blood donation on LifeLink is strictly non-commercial and free.

---

## Key Features

### Emergency Response & Smart Matching
- **Bidirectional Blood Compatibility Engine (`shared/blood.ts`)**: Interactive compatibility matrix on the home page displays both **Can Donate To** (e.g., `O-` Universal Donor for all 8 groups) and **Can Receive From** (`AB+` Universal Recipient), deep-linking straight to pre-filtered donor search (`/donors?group=...`).
- **Emergency Blood Request & 7-Stage Rescue Tracker (`/request`, `/tracker`)**: Submits priority requests (`CRITICAL`, `HIGH`, `PLANNED`) across blood components (`Whole Blood`, `PRBC`, `Platelets`, `FFP`, `Cryoprecipitate`) with ranked matching scores, alternative backup source finder, and live stage tracking (`Submitted` -> `Verification Pending` -> `Verified` -> `Source Identified` -> `Blood Bank Confirmed` -> `Fulfilled` -> `Closed`).
- **Smart Emergency Donor Circle (`/donor-circle`)**: Dispatches distance-filtered alerts to consented, eligible donors within a configurable radius and collects `Available`, `Unavailable`, or `Need More Information` responses.

### Multi-Layer Map, Indian PIN & Geolocation Stack
- **3-Layer Interactive Map (`/map`)**: OpenStreetMap + Leaflet displaying **Layer 1: Potential Donors (privacy-fuzzed coordinates)**, **Layer 2: Verified Blood Banks**, and **Layer 3: Hospitals** with distance sorting, radius filter (`25 km`, `60 km`, `150 km`, `All`), and Google Maps navigation links.
- **Click-to-Pin & Free Public Geo APIs (`server/routes/location.ts`)**:
  - **India Postal PIN (`api.postalpincode.in`) & Zippopotam.us**: Server-proxied 6-digit Indian PIN lookup auto-filling **State**, **District**, **City**, **Area**, and GPS coordinates across the Map and Donor Registration.
  - **Photon (Komoot OSM) & Nominatim OpenStreetMap**: India-biased place autocomplete and reverse geocoding when clicking anywhere on the map or pin.
  - **Hybrid Network + Hardware GPS (`ipwho.is` + Browser Geolocation)**: Uses high-accuracy satellite GPS (`<= 1000 m`) on phones/Capacitor while transparently resolving coarse desktop browser IP estimates via `ipwho.is` and persisting confirmed city locations.

### Donor Lifecycle, Records & Archival Certificates
- **Detailed Donor Registration (`/donate`)**: Enforces 18+ age verification, captures height (`cm`), weight (`kg`) with <50 kg advisory, health/disease flags, emergency consent, PIN/GPS pinning, and masked phone numbers.
- **Digital Donor Identity Card (`/donor-card`, `/verify/:donorCode`)**: Generates tamper-resistant QR verification passes hiding sensitive home addresses publicly.
- **Database-Backed Donation History & Certificates (`/donation-history`)**:
  - Backed by Prisma (`/api/donations`) with strict separation between donor registration and verified completed donations.
  - Authorized **Blood Bank** and **Admin** staff record, verify, reject, or toggle certificates via `/blood-bank` and `/admin`.
  - Renders print-ready A4 landscape **Certificates of Appreciation** featuring archival ivory framing, an embossed guilloché institutional seal (`public/images/lifelink-seal.jpg`), live QR verification links (`/donation-history?verify=...`), PDF export (`jspdf`), browser print, and Web Share support.
- **HemoHeroes & Community Camps (`/hemo-heroes`, `/camps`, `/eligibility`, `/assistant`)**: Automatic badge unlocking (`First-Time Hero`, `Life Saver`, `Community Champion`), safe interval reminders (90 days), campus/NGO/hospital camp registration, preliminary eligibility awareness check, and rule-grounded donation assistant.

### Operations, Analytics & Role-Based Security
- **Role-Based Access Control (`/auth`, `/profile`)**: Separate authenticated portals for `DONOR`, `SEEKER`, `BLOOD_BANK`, and `ADMIN` with `bcryptjs` password hashing, JWT bearer sessions, Email OTP verification & password reset, password visibility toggles, and `?next=` post-login redirects.
- **Blood Bank & Admin Command Centers (`/blood-bank`, `/admin`, `/analytics`)**: Component inventory management with low-stock/expiry alerts, Chart.js demand & shortage early-warning analytics distinguishing projected shortfalls from confirmed stockouts, institution verification, user moderation, and persistent `AuditLog` trails.

### Accessibility & All 22 Scheduled Indian Languages
- **31 Supported Languages (`src/i18n/`)**: Clean single-column dropdown organized by country & region (**India** first across Pan-India, South, West, North & Central, and East & Northeast regions; followed by **International** regions). Includes English, all **22 Scheduled Indian Languages** (`as`, `bn`, `brx`, `doi`, `gu`, `hi`, `kn`, `ks`, `kok`, `mai`, `ml`, `mni`, `mr`, `ne`, `or`, `pa`, `sa`, `sat`, `sd`, `ta`, `te`, `ur`), plus `ar`, `es`, `fr`, `pt`, `id`, `sw`, `zh`, and `ja`.
- **RTL Layout & Script Typography**: Automatic `dir="rtl"` for Urdu, Kashmiri, Sindhi, and Arabic, backed by multi-script Noto fonts.
- **Multilingual Web Speech Read Aloud & Visual Controls (`AccessibilityMenu.tsx`)**: Play, Pause, Resume, and Stop controls matching device voices to the selected language (with transparent fallback prompt when an OS voice is missing), Android Chrome sentence chunking, Dark Mode, High Contrast Mode, Simple Mode, and scalable text sizing (`85%`–`150%`).

---

## System Architecture

```mermaid
flowchart LR
    Client["Web SPA & Future Capacitor App<br/>(React 18 · Vite · Tailwind · Leaflet)"]
    API["Express 5 REST API (server/)<br/>JWT Auth · Zod · Helmet · Rate Limit"]
    DB[("Prisma ORM<br/>SQLite (Local) / PostgreSQL (Prod)")]
    PublicGeo["Free Public Geo APIs<br/>Nominatim · Photon · Postal PIN<br/>Zippopotam.us · ipwho.is"]

    Client -->|"HTTPS / JSON + Bearer JWT"| API
    API -->|"Type-safe Queries & Audit Logs"| DB
    API -->|"Cached 2.5s Timeout Proxy"| PublicGeo
```

---

## Project Structure

```text
LifeLink/
├── prisma/
│   ├── schema.prisma            # Local SQLite database schema (16 models)
│   ├── schema.postgres.prisma   # Production PostgreSQL schema (Render / Neon / Supabase)
│   └── seed.ts                  # Idempotent database seed (users, banks, donors, requests, certificates)
├── shared/
│   ├── blood.ts                 # Blood groups, bidirectional compatibility, Haversine distance, age helpers
│   └── schemas.ts               # Shared Zod request/response validation schemas
├── server/
│   ├── app.ts                   # Express app factory, CORS (web + Capacitor), static SPA fallback
│   ├── index.ts                 # API bootstrap + seed check
│   ├── config.ts                # Env guards, JWT secret enforcement, Indian city aliases & coords
│   ├── db.ts                    # PrismaClient singleton
│   ├── middleware/              # JWT auth, role guards, Zod/AppError handler
│   ├── services/                # Audit logger, smart blood matching engine, notifications
│   └── routes/                  # auth, dashboard, donors, requests, bloodBanks, donations, camps, analytics, assistant, notifications, admin, location
├── src/
│   ├── components/              # Navbar, MobileTabBar, Sidebar, PageBanner, AccessibilityMenu, LanguageSelect, DonationCertificateModal, DonationVerificationManager
│   ├── context/                 # AuthContext
│   ├── i18n/                    # i18next setup, country/region registry, 25+ locale JSON files
│   ├── lib/                     # api client, speech chunker/matcher, certificatePdf, donationHistory, locationApi, locationPrefs
│   └── pages/                   # Home, Auth, Dashboard, Donate, FindDonors, Request, LiveMap, BloodAvailability, BloodBankDashboard, DonorCircle, DonorCard, DonationHistory, HemoHeroes, Eligibility, Tracker, Assistant, Camps, Analytics, Profile, AdminDashboard, About, HowItWorks
├── public/images/
│   └── lifelink-seal.jpg        # Institutional crest seal embedded in certificates & PDF exports
├── tests/                       # Vitest + Supertest suite (31 tests across 6 test files)
├── render.yaml                  # Render Blueprint (Managed PostgreSQL + Node Web Service)
├── DEPLOYMENT.md                # Friend-ready Render deployment & DB setup instructions
└── .env.example                 # Environment variable template
```

---

## API Reference

| Module | Endpoints | Access |
| :--- | :--- | :--- |
| **Health** | `GET /api/health` | Public |
| **Auth** | `POST /api/auth/register`, `/verify-otp`, `/resend-otp`, `/login`, `/forgot-password`, `/reset-password`, `/logout`, `GET /me`, `PATCH /profile` | Public / Bearer JWT |
| **Dashboard** | `GET /api/dashboard` | Public |
| **Donors** | `GET /api/donors/search`, `GET /verify/:donorCode`, `POST /register`, `GET /me/card`, `PATCH /me/availability` | Public (masked) / Donor JWT |
| **Requests** | `GET /api/requests`, `GET /:id`, `POST /`, `GET /:id/backups`, `POST /:id/trigger-circle`, `PATCH /:id/stage`, `POST /:id/circle-respond` | Public / Authenticated |
| **Blood Banks & Map** | `GET /api/blood-banks/directory`, `GET /map-layers`, `GET /my-bank`, `PUT /my-bank/inventory` | Public / `BLOOD_BANK`, `ADMIN` |
| **Donations & Certs** | `GET /api/donations`, `GET /verify/:code`, `GET /manage`, `POST /`, `PATCH /:id/verify`, `PATCH /:id/status`, `PATCH /:id/certificate` | Public (verified) / `BLOOD_BANK`, `ADMIN` |
| **Camps & Analytics** | `GET / POST /api/camps`, `POST /api/camps/:id/register`, `GET /api/analytics`, `POST /api/eligibility`, `POST /api/assistant/chat` | Public / Authenticated |
| **Location & PIN** | `GET /api/location/reverse`, `GET /search`, `GET /pincode/:pin`, `GET /ip` | Public (cached proxy) |
| **Admin** | `GET /api/admin/overview`, `PATCH /users/:id/status`, `PATCH /blood-banks/:id/verify`, `PATCH /camps/:id/verify` | `ADMIN` only |

---

## Local Development Setup

### Prerequisites
- **Node.js** `>= 18`
- **npm** `>= 9`

### 1. Install Dependencies & Configure Environment
```bash
git clone https://github.com/akshataggovanakoppa-arch/LifeLink.git
cd LifeLink
npm install
cp .env.example .env
```

### 2. Initialize & Seed Local Database (SQLite)
```bash
npx prisma generate
npx prisma db push
npm run db:seed
```

### 3. Start Full-Stack Development Server
```bash
npm run dev
```
- **Web App**: `http://localhost:5173`
- **Backend API**: `http://localhost:4000` (automatically proxied from `/api`)

---

## Available Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Runs Express API (`:4000`) and Vite frontend (`:5173`) concurrently |
| `npm run typecheck` | Typechecks both client (`tsconfig.json`) and server (`tsconfig.server.json`) |
| `npm test` | Executes all **31 tests across 6 Vitest suites** |
| `npm run build` | Compiles production frontend bundle into `dist/` |
| `npm run build:server` | Bundles Node ESM server into `dist-server/index.mjs` via `esbuild` |
| `npm run build:all` | Builds both `dist/` and `dist-server/index.mjs` for deployment |
| `npm run build:mobile` | Compiles web bundle and syncs native assets into `android/` |
| `npm start` | Starts the compiled production server serving both API & SPA |
| `npm run db:push` | Pushes local SQLite schema changes |
| `npm run db:postgres:generate` | Generates Prisma Client using `prisma/schema.postgres.prisma` |
| `npm run db:postgres:push` | Pushes schema to PostgreSQL in production |
| `npm run db:seed` | Seeds realistic institutions, donors, inventory, requests, and verified certificates |

---

## Verification & Test Coverage

The test suite in `tests/` verifies end-to-end APIs, database persistence, role permissions, compatibility math, localization, and external location fallbacks:

- `tests/api.test.ts` — Auth registration/OTP/login, under-18 donor rejection, height/weight/diseases/location persistence, emergency request & donor circle matching, role-based access control, analytics/assistant fallback, and DB-backed donation certificate verification.
- `tests/donation-history.test.ts` — Donation verification state rules, filtering, and certificate enable/revoke logic.
- `tests/blood.test.ts` — Bidirectional donor/recipient blood compatibility symmetry (`O-` universal donor, `AB+` universal recipient).
- `tests/i18n-speech.test.ts` — All 22 Scheduled Indian Languages, RTL checks, country/region priority ordering, voice selection, and Android Chrome TTS chunking.
- `tests/location.test.ts` — Coordinate validation, 6-digit Indian PIN parsing (`api.postalpincode.in` + `zippopotam.us`), `ipwho.is` + Nominatim resolution, and offline city fallback.

---

## Deployment (Vercel + Supabase PostgreSQL / Render)

- **Live Production URL**: `https://lifelink-bloodconnect.vercel.app` (also aliased at `https://lifelink-blood-connect-bay.vercel.app`)
- **Database**: Managed **Supabase PostgreSQL 17** (`ap-south-1`, [`prisma/schema.postgres.prisma`](prisma/schema.postgres.prisma))
- **Serverless Entry & Config**: [`api/index.ts`](api/index.ts), [`server/vercel.ts`](server/vercel.ts), and [`vercel.json`](vercel.json)
- **Alternative Render Blueprint**: Pre-wired in [`render.yaml`](render.yaml) and documented in [`DEPLOYMENT.md`](DEPLOYMENT.md).

---

## Mobile App Conversion (Capacitor)

LifeLink includes a configured **Capacitor Android** project (`capacitor.config.ts`, `android/`):
- **CORS (`server/config.ts`)** includes `capacitor://localhost`, `http://localhost`, and `https://localhost`.
- **Native Bridges (`src/lib/native.ts`)** use `@capacitor/geolocation` for satellite GPS on mobile devices, `@capacitor/share` for donation certificate sharing, and `@capacitor/app` for Android hardware Back button navigation.
- **API Client (`src/lib/api.ts`)** reads `VITE_API_URL` so mobile builds talk directly to the hosted Render backend (`npm run build:mobile`).
- **Branded Assets & Manifest (`android/app/src/main/res/`)** include LifeLink adaptive icons, splash screens, and location permissions (`ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`). See [`DEPLOYMENT.md`](DEPLOYMENT.md) for APK / Play Store `.aab` instructions.

---

## License

This project is licensed under the **MIT License** — see the [`LICENSE`](LICENSE) file for full details.
