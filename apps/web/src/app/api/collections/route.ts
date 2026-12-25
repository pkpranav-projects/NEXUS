import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { collections, getDb, userItemStates } from "@nexus/db";
import { getAuthUser, jsonError } from "@/lib/server";

const CreateCollectionSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().max(400).default(""),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#4f46e5"),
  isResearchFolder: z.boolean().default(false),
});

export async function GET(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);
  const db = await getDb();
  const [cols, states] = await Promise.all([
    db.select().from(collections).where(eq(collections.userId, auth.userId)),
    db.select().from(userItemStates).where(eq(userItemStates.userId, auth.userId)),
  ]);
  const counts = new Map<string, number>();
  for (const s of states) {
    for (const cid of s.collectionIds ?? []) {
      counts.set(cid, (counts.get(cid) ?? 0) + 1);
    }
  }
  return NextResponse.json({
    collections: cols.map((c) => ({ ...c, itemCount: counts.get(c.id) ?? 0 })),
  });
}

export async function POST(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);
  const body = await req.json().catch(() => null);
  const parsed = CreateCollectionSchema.safeParse(body);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid collection", 400);

  const db = await getDb();
  const id = `col_${crypto.randomUUID().slice(0, 12)}`;
  await db.insert(collections).values({
    id,
    userId: auth.userId,
    name: parsed.data.name,
    description: parsed.data.description,
    color: parsed.data.color,
    isResearchFolder: parsed.data.isResearchFolder,
  });
  const [created] = await db.select().from(collections).where(eq(collections.id, id));
  return NextResponse.json({ collection: { ...created, itemCount: 0 } }, { status: 201 });
}

export async function DELETE(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return jsonError("Missing id", 400);
  const db = await getDb();
  await db.delete(collections).where(and(eq(collections.id, id), eq(collections.userId, auth.userId)));
  return NextResponse.json({ ok: true });
}
