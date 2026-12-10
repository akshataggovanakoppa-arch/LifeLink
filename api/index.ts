import { createApp } from "../server/app";
import { prisma } from "../server/db";
import { seedDatabase } from "../prisma/seed";

const app = createApp();
let seedPromise: Promise<void> | null = null;

function ensureSeeded() {
  if (!seedPromise) {
    seedPromise = seedDatabase(prisma).catch((err) => {
      seedPromise = null;
      console.warn("Initial database seed skipped/failed:", err instanceof Error ? err.message : err);
    });
  }
  return seedPromise;
}

export default async function handler(req: any, res: any) {
  await ensureSeeded();
  return app(req, res);
}
