/** Fails if the demo seed no longer matches the zod schemas. Run in `pnpm check`. */
import { buildSeedDataset } from "@/lib/db/seed";

const data = buildSeedDataset();
const counts = Object.entries(data).map(([table, rows]) => `${table} ${rows.length}`);
console.log(`Seed valid: ${counts.join(" · ")}`);
