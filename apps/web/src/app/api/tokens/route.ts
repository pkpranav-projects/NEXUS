import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { apiTokens, getDb } from "@nexus/db";
import { generateApiToken } from "@nexus/security";
import { getAuthUser, jsonError } from "@/lib/server";

const CreateTokenSchema = z.object({
  name: z.string().trim().min(1).max(80),
  scopes: z.array(z.enum(["read", "capture", "admin"])).min(1).default(["read", "capture"]),
});

export async function GET(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);
  const db = await getDb();
  const rows = await db
    .select({
      id: apiTokens.id,
      name: apiTokens.name,
      prefix: apiTokens.prefix,
      scopes: apiTokens.scopes,
      lastUsedAt: apiTokens.lastUsedAt,
      revokedAt: apiTokens.revokedAt,
      createdAt: apiTokens.createdAt,
    })
    .from(apiTokens)
    .where(eq(apiTokens.userId, auth.userId));
  return NextResponse.json({ tokens: rows });
}

export async function POST(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);
  const body = await req.json().catch(() => null);
  const parsed = CreateTokenSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid token request", 400);

  const generated = generateApiToken();
  const id = `tok_${crypto.randomUUID().slice(0, 12)}`;
  const db = await getDb();
  await db.insert(apiTokens).values({
    id,
    userId: auth.userId,
    name: parsed.data.name,
    prefix: generated.prefix,
    tokenHash: generated.hash,
    scopes: parsed.data.scopes,
  });

  // Raw token is shown ONCE on creation and never stored in plaintext
  return NextResponse.json(
    {
      token: generated.raw,
      meta: {
        id,
        name: parsed.data.name,
        prefix: generated.prefix,
        scopes: parsed.data.scopes,
      },
    },
    { status: 201 }
  );
}

export async function DELETE(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return jsonError("Missing id", 400);
  const db = await getDb();
  await db
    .update(apiTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(apiTokens.id, id), eq(apiTokens.userId, auth.userId)));
  return NextResponse.json({ ok: true });
}
