import { getDb, getDbDriver } from "../src/lib/db";
import { seedDatabase } from "../src/lib/db/seed";

async function main() {
  const db = await getDb();
  const stats = await seedDatabase(db);
  console.log(
    `[seed] Driver=${getDbDriver()} | Seeded ${stats.restaurants} restaurants, ${stats.dishes} dishes, ${stats.demoUsers} demo users.`
  );
  process.exit(0);
}

main().catch((err) => {
  console.error("[seed] Failed:", err);
  process.exit(1);
});
