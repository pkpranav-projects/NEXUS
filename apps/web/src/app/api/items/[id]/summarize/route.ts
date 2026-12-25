import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq, isNull, or } from "drizzle-orm";
import { getDb, itemEnrichments, items, userSecrets, users } from "@nexus/db";
import { AiProviderSettingsSchema } from "@nexus/shared-types";
import { summarizeItemWithAi } from "@nexus/ai-gateway";
import { decryptSecret } from "@nexus/security";
import { getAuthUser, jsonError } from "@/lib/server";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);

  const { id } = await context.params;
  const itemId = decodeURIComponent(id);
  const db = await getDb();

  const itemRows = await db
    .select()
    .from(items)
    .where(and(eq(items.id, itemId), or(isNull(items.ownerUserId), eq(items.ownerUserId, auth.userId))))
    .limit(1);
  const item = itemRows[0];
  if (!item) return jsonError("Item not found", 404);

  const userRows = await db.select().from(users).where(eq(users.id, auth.userId)).limit(1);
  const prefs = (userRows[0]?.preferences ?? {}) as Record<string, unknown>;
  const aiSettings = AiProviderSettingsSchema.parse(prefs.ai ?? {});
  if (!aiSettings.enabled || aiSettings.provider === "disabled") {
    return jsonError("AI is disabled. Configure an optional provider in Settings -> AI Providers to generate summaries.", 400);
  }

  let apiKey: string | null = null;
  const secretRows = await db
    .select()
    .from(userSecrets)
    .where(and(eq(userSecrets.userId, auth.userId), eq(userSecrets.name, `ai_key:${aiSettings.provider}`)))
    .limit(1);
  if (secretRows[0]) {
    try {
      apiKey = decryptSecret(secretRows[0].encryptedValue);
    } catch {
      apiKey = null;
    }
  }

  try {
    const result = await summarizeItemWithAi(aiSettings, apiKey, {
      title: item.title,
      url: item.url,
      source: item.source,
      description: item.description,
      tags: Array.isArray(item.tags) ? item.tags : [],
    });

    const existing = await db
      .select()
      .from(itemEnrichments)
      .where(and(eq(itemEnrichments.userId, auth.userId), eq(itemEnrichments.itemId, itemId)))
      .limit(1);
    const now = new Date();
    if (existing[0]) {
      await db
        .update(itemEnrichments)
        .set({
          summary: result.summary,
          keyTakeaways: result.keyTakeaways,
          suggestedTags: result.suggestedTags,
          model: result.model,
          createdAt: now,
        })
        .where(eq(itemEnrichments.id, existing[0].id));
    } else {
      await db.insert(itemEnrichments).values({
        id: `enr_${crypto.randomUUID().slice(0, 14)}`,
        itemId,
        userId: auth.userId,
        summary: result.summary,
        keyTakeaways: result.keyTakeaways,
        suggestedTags: result.suggestedTags,
        model: result.model,
        promptVersion: "v1",
        createdAt: now,
      });
    }

    return NextResponse.json({
      enrichment: {
        itemId,
        summary: result.summary,
        keyTakeaways: result.keyTakeaways,
        suggestedTags: result.suggestedTags,
        entities: [],
        noveltyScore: null,
        model: result.model,
        promptVersion: "v1",
        createdAt: now.toISOString(),
      },
    });
  } catch (err) {
    return jsonError((err as Error).message, 502);
  }
}
