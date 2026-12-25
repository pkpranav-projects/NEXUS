import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { connectors, getDb, spaces, users } from "@nexus/db";
import { INTENT_PRESETS, IntentPresetIdSchema } from "@nexus/shared-types";
import { syncAllEnabledConnectors } from "@nexus/ingestion";
import { getAuthUser, jsonError } from "@/lib/server";

const OnboardingSchema = z.object({
  intent: IntentPresetIdSchema,
  interests: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  enabledKinds: z.array(z.string()).optional(),
  syncNow: z.boolean().default(true),
});

export async function POST(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);

  const body = await req.json().catch(() => null);
  const parsed = OnboardingSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid onboarding payload", 400);

  const preset = INTENT_PRESETS.find((p) => p.id === parsed.data.intent) ?? INTENT_PRESETS[0]!;
  const db = await getDb();

  const userConnectors = await db.select().from(connectors).where(eq(connectors.userId, auth.userId));
  const allowedKinds = new Set(parsed.data.enabledKinds ?? preset.recommendedSources);
  const activeIds: string[] = [];

  for (const c of userConnectors) {
    const shouldEnable = allowedKinds.has(c.kind);
    await db.update(connectors).set({ enabled: shouldEnable }).where(eq(connectors.id, c.id));
    if (shouldEnable) activeIds.push(c.id);
  }

  const userSpaces = await db.select().from(spaces).where(eq(spaces.userId, auth.userId));
  const defaultSpace = userSpaces.find((s) => s.isDefault) ?? userSpaces[0];
  const interests = parsed.data.interests?.length ? parsed.data.interests : preset.interests;
  if (defaultSpace) {
    await db
      .update(spaces)
      .set({
        name: preset.defaultSpaceName,
        description: preset.tagline,
        intent: preset.id,
        interests,
        connectorIds: activeIds,
        rankingMode: preset.rankingMode,
        rankingWeights: preset.rankingWeights,
      })
      .where(eq(spaces.id, defaultSpace.id));
  }

  await db
    .update(users)
    .set({ onboarded: true, primaryIntent: preset.id, updatedAt: new Date() })
    .where(eq(users.id, auth.userId));

  let syncReports: unknown[] = [];
  if (parsed.data.syncNow) {
    syncReports = await syncAllEnabledConnectors(auth.userId);
  }

  return NextResponse.json({
    ok: true,
    intent: preset.id,
    spaceName: preset.defaultSpaceName,
    syncReports,
  });
}
