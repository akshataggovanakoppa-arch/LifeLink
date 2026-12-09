import "dotenv/config";
import { createApp } from "./app";
import { config } from "./config";
import { seedDatabase } from "../prisma/seed";
import { prisma } from "./db";

async function start() {
  await seedDatabase(prisma);
  const app = createApp();
  app.listen(config.port, () => {
    console.log(`LifeLink API running at http://localhost:${config.port}`);
  });
}

start().catch((err) => {
  console.error("Failed to start LifeLink API:", err);
  process.exit(1);
});
