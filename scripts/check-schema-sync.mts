/**
 * Fails if the Postgres enums in supabase/migrations drift from DB_ENUMS in types/enums.ts.
 * Run with `pnpm check:schema` (Node strips the TS types natively).
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { DB_ENUMS } from "../types/enums.ts";

const dir = join(import.meta.dirname, "..", "supabase", "migrations");
const sql = readdirSync(dir)
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => readFileSync(join(dir, f), "utf8"))
  .join("\n");

const sqlEnums = new Map<string, string[]>();
for (const m of sql.matchAll(/create type public\.(\w+) as enum \(([^)]*)\)/gi)) {
  const values = [...m[2].matchAll(/'([^']+)'/g)].map((v) => v[1]);
  sqlEnums.set(m[1], values);
}

const problems: string[] = [];
const tsEnums = DB_ENUMS as Record<string, readonly string[]>;

for (const [name, tsValues] of Object.entries(tsEnums)) {
  const sqlValues = sqlEnums.get(name);
  if (!sqlValues) problems.push(`${name}: in types/enums.ts but not in the migrations`);
  else if (sqlValues.join(",") !== tsValues.join(","))
    problems.push(`${name}: SQL [${sqlValues.join(", ")}] vs TS [${tsValues.join(", ")}]`);
}
for (const name of sqlEnums.keys()) {
  if (!(name in tsEnums)) problems.push(`${name}: in the migrations but not in types/enums.ts`);
}

if (problems.length > 0) {
  console.error("Schema enums out of sync:\n  " + problems.join("\n  "));
  process.exit(1);
}
console.log(`Schema enums in sync (${sqlEnums.size} enums).`);
