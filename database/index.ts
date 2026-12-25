import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite, type PgliteDatabase } from "drizzle-orm/pglite";
import { drizzle as drizzlePostgres, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.ts";

export type NexusDb = PgliteDatabase<typeof schema> | PostgresJsDatabase<typeof schema>;

interface GlobalDbCache {
  nexusDb?: NexusDb;
  nexusInitPromise?: Promise<NexusDb>;
  nexusPgliteClient?: PGlite;
  nexusPgClient?: ReturnType<typeof postgres>;
}

const g = globalThis as unknown as GlobalDbCache;

function findMigrationSql(): string {
  const candidates = [
    path.resolve(process.cwd(), "database/migrations/0001_init.sql"),
    path.resolve(process.cwd(), "../../database/migrations/0001_init.sql"),
    ...(process.env.NEXUS_MIGRATIONS_DIR
      ? [path.resolve(process.env.NEXUS_MIGRATIONS_DIR, "0001_init.sql")]
      : []),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      return fs.readFileSync(p, "utf8");
    }
  }
  throw new Error(`Could not locate 0001_init.sql. Searched: ${candidates.join(", ")}`);
}

function defaultDataDir(): string {
  if (process.env.NEXUS_DATA_DIR?.trim()) return path.join(path.resolve(process.env.NEXUS_DATA_DIR.trim()), "pglite");
  // Anchor to monorepo root if invoked from apps/web
  const cwd = process.cwd();
  if (cwd.endsWith(path.join("apps", "web"))) {
    return path.resolve(cwd, "../../data/pglite");
  }
  return path.resolve(cwd, "data/pglite");
}

export async function getDb(): Promise<NexusDb> {
  if (g.nexusDb) return g.nexusDb;
  if (g.nexusInitPromise) return g.nexusInitPromise;

  g.nexusInitPromise = (async () => {
    const migrationSql = findMigrationSql();
    const databaseUrl = process.env.DATABASE_URL?.trim();

    if (databaseUrl && (databaseUrl.startsWith("postgres://") || databaseUrl.startsWith("postgresql://"))) {
      const sqlClient = postgres(databaseUrl, {
        max: 5,
        prepare: false, // compatible with Supabase / Neon transaction poolers
      });
      // Execute DDL idempotently on first boot
      await sqlClient.unsafe(migrationSql);
      g.nexusPgClient = sqlClient;
      g.nexusDb = drizzlePostgres(sqlClient, { schema });
      return g.nexusDb;
    }

    // Zero-setup local PostgreSQL runtime via PGlite (WASM)
    const dir = process.env.NEXUS_PGLITE_MEMORY === "1" ? undefined : defaultDataDir();
    if (dir) fs.mkdirSync(dir, { recursive: true });
    const client = dir ? new PGlite(dir) : new PGlite();
    await client.waitReady;
    await client.exec(migrationSql);
    g.nexusPgliteClient = client;
    g.nexusDb = drizzlePglite(client, { schema });
    return g.nexusDb;
  })();

  try {
    return await g.nexusInitPromise;
  } catch (err) {
    g.nexusInitPromise = undefined;
    throw err;
  }
}

export function getDbMode(): "postgres" | "pglite" {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  return databaseUrl && /^postgres(ql)?:\/\//.test(databaseUrl) ? "postgres" : "pglite";
}

export async function closeDb(): Promise<void> {
  if (g.nexusPgliteClient) {
    await g.nexusPgliteClient.close();
    g.nexusPgliteClient = undefined;
  }
  if (g.nexusPgClient) {
    await g.nexusPgClient.end();
    g.nexusPgClient = undefined;
  }
  g.nexusDb = undefined;
  g.nexusInitPromise = undefined;
}

export * from "./schema.ts";
