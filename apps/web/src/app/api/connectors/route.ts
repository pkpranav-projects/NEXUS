import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { connectors, getDb } from "@nexus/db";
import { SourceKindSchema } from "@nexus/shared-types";
import { getAuthUser, jsonError } from "@/lib/server";

const CreateConnectorSchema = z.object({
  name: z.string().trim().min(1).max(120),
  kind: SourceKindSchema,
  description: z.string().max(500).default(""),
  enabled: z.boolean().default(true),
  config: z.record(z.unknown()).default({}),
  credibilityWeight: z.number().min(0).max(1).default(0.75),
  refreshIntervalMinutes: z.number().int().min(15).max(1440).default(60),
});

const PatchConnectorSchema = CreateConnectorSchema.partial().extend({
  id: z.string().min(1),
});

export async function GET(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);
  const db = await getDb();
  const rows = await db.select().from(connectors).where(eq(connectors.userId, auth.userId));
  return NextResponse.json({ connectors: rows });
}

export async function POST(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);
  const body = await req.json().catch(() => null);
  const parsed = CreateConnectorSchema.safeParse(body);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid connector config", 400);

  const db = await getDb();
  const id = `conn_${crypto.randomUUID().slice(0, 12)}`;
  await db.insert(connectors).values({
    id,
    userId: auth.userId,
    name: parsed.data.name,
    kind: parsed.data.kind,
    description: parsed.data.description,
    enabled: parsed.data.enabled,
    config: parsed.data.config,
    credibilityWeight: parsed.data.credibilityWeight,
    refreshIntervalMinutes: parsed.data.refreshIntervalMinutes,
  });
  const [created] = await db.select().from(connectors).where(eq(connectors.id, id));
  return NextResponse.json({ connector: created }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);
  const body = await req.json().catch(() => null);
  const parsed = PatchConnectorSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid update payload", 400);

  const db = await getDb();
  const { id, ...fields } = parsed.data;
  const existing = await db.select().from(connectors).where(and(eq(connectors.id, id), eq(connectors.userId, auth.userId))).limit(1);
  if (!existing[0]) return jsonError("Connector not found", 404);

  await db
    .update(connectors)
    .set({
      ...(fields.name !== undefined ? { name: fields.name } : {}),
      ...(fields.description !== undefined ? { description: fields.description } : {}),
      ...(fields.enabled !== undefined ? { enabled: fields.enabled } : {}),
      ...(fields.config !== undefined ? { config: fields.config, version: existing[0].version + 1 } : {}),
      ...(fields.credibilityWeight !== undefined ? { credibilityWeight: fields.credibilityWeight } : {}),
      ...(fields.refreshIntervalMinutes !== undefined ? { refreshIntervalMinutes: fields.refreshIntervalMinutes } : {}),
    })
    .where(and(eq(connectors.id, id), eq(connectors.userId, auth.userId)));

  const [updated] = await db.select().from(connectors).where(eq(connectors.id, id));
  return NextResponse.json({ connector: updated });
}

export async function DELETE(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return jsonError("Missing connector id", 400);
  const db = await getDb();
  await db.delete(connectors).where(and(eq(connectors.id, id), eq(connectors.userId, auth.userId)));
  return NextResponse.json({ ok: true });
}
