import "dotenv/config";
import { ensureDatabaseSeeded } from "../src/db/seed";
import { pool } from "../src/db";

async function main() {
  console.log("Running idempotent Nana Bene I Foundation database seed...");
  await ensureDatabaseSeeded();
  console.log("Seed completed cleanly without overwriting existing records.");
  await pool.end();
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
