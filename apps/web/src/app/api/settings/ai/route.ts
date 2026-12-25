import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, userSecrets, users } from "@nexus/db";
import { AiProviderSettingsSchema } from "@nexus/shared-types";
import { encryptSecret } from "@nexus/security";
import { getAuthUser, jsonError } from "@/lib/server";

const SaveAiSchema = AiProviderSettingsSchema.extend({
  apiKey: z.string().max(400).optional(),
  clearApiKey: z.boolean().optional(),
  githubPat: z.string().max(400).optional(),
});

export async function GET(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);
  const db = await getDb();
  const [userRows, secretRows] = await Promise.all([
    db.select().from(users).where(eq(users.id, auth.userId)).limit(1),
    db.select({ name: userSecrets.name, updatedAt: userSecrets.updatedAt }).from(userSecrets).where(eq(userSecrets.userId, auth.userId)),
  ]);
  const prefs = (userRows[0]?.preferences ?? {}) as Record<string, unknown>;
  const settings = AiProviderSettingsSchema.parse(prefs.ai ?? {});
  const configuredSecrets = secretRows.map((s) => s.name);

  return NextResponse.json({
    settings,
    hasApiKey: configuredSecrets.includes(`ai_key:${settings.provider}`),
    hasGithubPat: configuredSecrets.includes("github_pat"),
    configuredSecrets,
  });
}

export async function PATCH(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);
  const body = await req.json().catch(() => null);
  const parsed = SaveAiSchema.safeParse(body);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid AI settings", 400);

  const { apiKey, clearApiKey, githubPat, ...aiSettings } = parsed.data;
  const db = await getDb();
  const userRows = await db.select().from(users).where(eq(users.id, auth.userId)).limit(1);
  const existingPrefs = (userRows[0]?.preferences ?? {}) as Record<string, unknown>;

  await db
    .update(users)
    .set({
      preferences: { ...existingPrefs, ai: aiSettings },
      updatedAt: new Date(),
    })
    .where(eq(users.id, auth.userId));

  const secretName = `ai_key:${aiSettings.provider}`;
  if (clearApiKey) {
    await db.delete(userSecrets).where(and(eq(userSecrets.userId, auth.userId), eq(userSecrets.name, secretName)));
  } else if (apiKey && apiKey.trim()) {
    await upsertSecret(auth.userId, secretName, apiKey.trim());
  }
  if (githubPat && githubPat.trim()) {
    await upsertSecret(auth.userId, "github_pat", githubPat.trim());
  }

  return NextResponse.json({ ok: true, settings: aiSettings });
}

async function upsertSecret(userId: string, name: string, value: string): Promise<void> {
  const db = await getDb();
  const enc = encryptSecret(value);
  const existing = await db
    .select()
    .from(userSecrets)
    .where(and(eq(userSecrets.userId, userId), eq(userSecrets.name, name)))
    .limit(1);
  if (existing[0]) {
    await db.update(userSecrets).set({ encryptedValue: enc, updatedAt: new Date() }).where(eq(userSecrets.id, existing[0].id));
  } else {
    await db.insert(userSecrets).values({
      id: `sec_${crypto.randomUUID().slice(0, 12)}`,
      userId,
      name,
      encryptedValue: enc,
    });
  }
}
