# LifeLink — Blood Connect Backend, Database & Deployment Guide

## Database Choice (Web + Capacitor Mobile)
LifeLink uses **Prisma ORM**, sharing the same REST API across both the React web app and the upcoming Capacitor mobile app:
- **Local Development**: Uses SQLite (`prisma/schema.prisma`, `DATABASE_URL="file:./dev.db"`) so developers can run `npm run dev` immediately with zero DB installation.
- **Production / Deployment**: Uses **PostgreSQL** (`prisma/schema.postgres.prisma`), compatible with Render Managed PostgreSQL, Supabase, or Neon.

---

## Deploying to Render (Single Web Service + Managed PostgreSQL)

A ready-to-use `render.yaml` Blueprint is included in the repository root.

1. Push this repository to GitHub.
2. In [Render Dashboard](https://dashboard.render.com/), click **New + -> Blueprint** and select this repository.
3. Render will automatically provision:
   - **`lifelink-db`** (Managed PostgreSQL)
   - **`lifelink-blood-connect`** (Node.js Web Service serving both `/api/*` and the compiled Vite SPA from `dist/`)
   - Secure auto-generated `JWT_SECRET`
4. Update `APP_ORIGIN` and `CORS_ORIGINS` on Render once your `.onrender.com` URL is assigned (include your Render URL plus `capacitor://localhost,http://localhost,https://localhost` for Capacitor).

---

## Local Verification Commands
```bash
npm install
npx prisma db push
npx tsx prisma/seed.ts
npm run dev
```

Production bundle check locally:
```bash
npm run build:all
```
