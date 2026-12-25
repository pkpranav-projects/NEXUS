import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, spaces } from "@nexus/db";
import { IntentPresetIdSchema, RankingModeSchema, RankingWeightsSchema } from "@nexus/shared-types";
import { getAuthUser, jsonError } from "@/lib/server";

const CreateSpaceSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().max(400).optional(),
  intent: IntentPresetIdSchema.default("custom"),
  accent: z.string().max(30).default("indigo"),
  interests: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  mutedTopics: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  connectorIds: z.array(z.string()).default([]),
  rankingMode: RankingModeSchema.default("most_relevant"),
  rankingWeights: RankingWeightsSchema.optional(),
});

const PatchSpaceSchema = CreateSpaceSchema.partial().extend({
  id: z.string().min(1),
  isDefault: z.boolean().optional(),
});

export async function GET(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);
  const db = await getDb();
  const rows = await db.select().from(spaces).where(eq(spaces.userId, auth.userId));
  return NextResponse.json({ spaces: rows });
}

export async function POST(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);
  const body = await req.json().catch(() => null);
  const parsed = CreateSpaceSchema.safeParse(body);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid space", 400);

  const db = await getDb();
  const baseSlug = parsed.data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "space";
  const slug = `${baseSlug}-${crypto.randomUUID().slice(0, 4)}`;
  const id = `spc_${crypto.randomUUID().slice(0, 12)}`;

  await db.insert(spaces).values({
    id,
    userId: auth.userId,
    name: parsed.data.name,
    slug,
    description: parsed.data.description ?? "",
    intent: parsed.data.intent,
    accent: parsed.data.accent,
    interests: parsed.data.interests,
    mutedTopics: parsed.data.mutedTopics,
    connectorIds: parsed.data.connectorIds,
    sourceFilters: [],
    rankingMode: parsed.data.rankingMode,
    rankingWeights: parsed.data.rankingWeights ?? { interests: 30, novelty: 20, momentum: 15, credibility: 15, recency: 15, diversity: 5 },
    isDefault: false,
  });

  const [created] = await db.select().from(spaces).where(eq(spaces.id, id));
  return NextResponse.json({ space: created }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);
  const body = await req.json().catch(() => null);
  const parsed = PatchSpaceSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid space update", 400);

  const db = await getDb();
  const { id, ...fields } = parsed.data;
  const existing = await db.select().from(spaces).where(and(eq(spaces.id, id), eq(spaces.userId, auth.userId))).limit(1);
  if (!existing[0]) return jsonError("Space not found", 404);

  if (fields.isDefault) {
    await db.update(spaces).set({ isDefault: false }).where(eq(spaces.userId, auth.userId));
  }
  await db
    .update(spaces)
    .set({
      ...(fields.name !== undefined ? { name: fields.name } : {}),
      ...(fields.description !== undefined ? { description: fields.description } : {}),
      ...(fields.interests !== undefined ? { interests: fields.interests } : {}),
      ...(fields.mutedTopics !== undefined ? { mutedTopics: fields.mutedTopics } : {}),
      ...(fields.connectorIds !== undefined ? { connectorIds: fields.connectorIds } : {}),
      ...(fields.rankingMode !== undefined ? { rankingMode: fields.rankingMode } : {}),
      ...(fields.rankingWeights !== undefined ? { rankingWeights: fields.rankingWeights } : {}),
      ...(fields.isDefault !== undefined ? { isDefault: fields.isDefault } : {}),
    })
    .where(and(eq(spaces.id, id), eq(spaces.userId, auth.userId)));

  const [updated] = await db.select().from(spaces).where(eq(spaces.id, id));
  return NextResponse.json({ space: updated });
}

export async function DELETE(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return jsonError("Missing id", 400);
  const db = await getDb();
  await db.delete(spaces).where(and(eq(spaces.id, id), eq(spaces.userId, auth.userId)));
  return NextResponse.json({ ok: true });
}
