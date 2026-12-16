import { config } from "dotenv";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { createDb } from "../src/db/client";

config({ path: ".env.local" });
config();

async function main() {
  const { client, db } = createDb();
  await migrate(db, { migrationsFolder: "./drizzle" });
  await client.end();
  console.log("Migrations appliquées.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
