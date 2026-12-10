# LifeLink — Blood Connect Backend, Cloud Deployment & Mobile App Guide

## Architecture & Database Parity
LifeLink uses **Prisma ORM**, sharing the same REST API across both the web application and the Capacitor Android mobile app:
- **Local Development**: Uses SQLite (`prisma/schema.prisma`, `DATABASE_URL="file:./dev.db"`) for zero-setup development.
- **Production Cloud**: Uses **PostgreSQL** (`prisma/schema.postgres.prisma`), ready for **Render Managed PostgreSQL**, Supabase, or Neon.

---

## Phase 1: Production Email OTP & AI Assistant Configuration

### 1. Live Email OTP Delivery (`server/services/mail.ts`)
Verification and password-reset OTPs automatically use real email delivery when configured:
- **Option A — Resend (Recommended for Render)**:
  - Set `RESEND_API_KEY` in Render Environment Variables.
  - Set `MAIL_FROM="LifeLink Blood Connect <noreply@yourdomain.com>"` (or `onboarding@resend.dev` while testing).
- **Option B — SMTP (Gmail App Password / Brevo / Zoho / SendGrid)**:
  - Set `SMTP_HOST`, `SMTP_PORT` (`587` or `465`), `SMTP_USER`, `SMTP_PASS`, and `MAIL_FROM`.
- **Safe Fallback**: When no email credentials are set locally, dev mode displays a preview code (`ALLOW_DEV_OTP_PREVIEW="true"`). In production (`render.yaml`), `ALLOW_DEV_OTP_PREVIEW` is strictly `"false"`.

### 2. First-Boot Database Seed
`server/index.ts` calls `seedDatabase(prisma)` on startup and exits immediately if users already exist, so initial seed institutions and sample data initialize once on first deploy without overwriting real records.

### 3. Optional LLM Assistant Key
Set `AI_API_KEY` (plus optional `AI_API_URL` and `AI_MODEL`) to enable live LLM responses on `/api/assistant/chat`. When unset, the built-in deterministic clinical guidance assistant handles requests safely.

---

## Phase 2: Deploy to Render (Web + API + Managed PostgreSQL)

A ready-to-use `render.yaml` Blueprint is included in the repository root.

1. In [Render Dashboard](https://dashboard.render.com/), click **New + -> Blueprint** and select this GitHub repository.
2. Render automatically provisions:
   - **`lifelink-db`** (Managed PostgreSQL)
   - **`lifelink-blood-connect`** (Node.js Web Service serving `/api/*` and the compiled Vite SPA from `dist/`)
   - Auto-generated secure `JWT_SECRET`
3. After deployment assigns your live URL (e.g. `https://lifelink-blood-connect.onrender.com`):
   - Set `APP_ORIGIN` = `https://lifelink-blood-connect.onrender.com`
   - Update `CORS_ORIGINS` = `https://lifelink-blood-connect.onrender.com,capacitor://localhost,http://localhost,https://localhost`
   - Add `RESEND_API_KEY` (or SMTP vars) and optional `AI_API_KEY`.
4. Verify health & live workflows:
   - `GET https://<your-app>.onrender.com/api/health` -> `{ "ok": true, "service": "LifeLink Blood Connect API" }`
   - Test Registration + Email OTP, Donor Search, Emergency Request + Rescue Tracker, Live Map PIN/GPS, Blood Bank Inventory update, and Donation History Certificate PDF download.

---

## Phase 3: Capacitor Android Build & Google Play Store Release

Capacitor (`@capacitor/core`, `@capacitor/android`, `@capacitor/geolocation`, `@capacitor/share`, `@capacitor/app`) is already wired into the repository (`capacitor.config.ts`, `src/lib/native.ts`, and `android/`).

### 1. Build Mobile Web Bundle Connected to Your Live Backend
Set `VITE_API_URL` to your live Render HTTPS backend URL before syncing Android assets:

```powershell
# PowerShell
$env:VITE_API_URL="https://YOUR-RENDER-APP.onrender.com"
npm run build:mobile
```

```bash
# macOS / Linux
VITE_API_URL="https://YOUR-RENDER-APP.onrender.com" npm run build:mobile
```

### 2. Build a Debug APK for Device Testing
Ensure `ANDROID_HOME` points to your Android SDK (e.g. `%LOCALAPPDATA%\Android\Sdk` on Windows):

```powershell
cd android
.\gradlew assembleDebug
```

Debug APK output: `android/app/build/outputs/apk/debug/app-debug.apk`

### 3. Generate Upload Keystore & Signed Play Store Bundle (`.aab`)
Create your private upload keystore (keep outside Git — `*.jks` / `*.keystore` are gitignored):

```bash
keytool -genkey -v -keystore lifelink-release.jks -alias lifelink-upload -keyalg RSA -keysize 2048 -validity 10000
```

Configure release signing in Android Studio (**Build -> Generate Signed Bundle / APK**) or Gradle `signingConfigs`, then build the release App Bundle:

```powershell
cd android
.\gradlew bundleRelease
```

Release bundle output: `android/app/build/outputs/bundle/release/app-release.aab`

### 4. Google Play Store Submission Checklist
- **Health & Medical Declaration**: Declare under Play Console *Health Apps* that LifeLink connects voluntary donors, hospitals, and verified blood banks for non-commercial coordination and does **not** perform clinical diagnosis, crossmatching, or transfusion clearance.
- **Data Safety & Permissions**:
  - `ACCESS_FINE_LOCATION` / `ACCESS_COARSE_LOCATION`: Used only when user triggers "Use My Location" on the Live Availability Map, Find Donors, or Donor Registration.
  - Contact & Blood Group data: Collected solely with user consent for donor matching and emergency alerts; private phone/address details are masked publicly.
- **Privacy Policy & Support URL**: Host and link your public Privacy Policy page (`https://<your-app>.onrender.com/about`).
- **Store Listing Assets**: Use LifeLink app icons (`public/icons/icon-512.png`), social preview (`public/images/og-preview.png`), and real mobile phone screenshots across Home, Live Map, Emergency Request, and Donation Certificate.

---

## Local Verification Commands
```bash
npm install
npx prisma db push
npm run db:seed
npm run dev
```

Full check before commits:
```bash
npm run typecheck
npm test
npm run build:all
```
