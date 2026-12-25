import { NextResponse } from "next/server";
import { and, eq, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { getDb, items, userItemStates } from "@nexus/db";
import { getAuthUser, jsonError } from "@/lib/server";

const PatchStateSchema = z.object({
  isSaved: z.boolean().optional(),
  isFavorite: z.boolean().optional(),
  isReadLater: z.boolean().optional(),
  isRead: z.boolean().optional(),
  isArchived: z.boolean().optional(),
  isHidden: z.boolean().optional(),
  feedback: z.number().int().min(-1).max(1).optional(),
  note: z.string().max(10000).optional(),
  customTags: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  collectionIds: z.array(z.string().trim().min(1).max(100)).max(20).optional(),
});

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);

  const { id } = await context.params;
  const itemId = decodeURIComponent(id);
  const body = await req.json().catch(() => null);
  const parsed = PatchStateSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid state payload", 400);

  const db = await getDb();
  // Enforce item visibility / isolation before modifying user state
  const target = await db
    .select({ id: items.id })
    .from(items)
    .where(and(eq(items.id, itemId), or(isNull(items.ownerUserId), eq(items.ownerUserId, auth.userId))))
    .limit(1);
  if (!target[0]) {
    return jsonError("Item not found", 404);
  }

  const now = new Date();
  const existing = await db
    .select()
    .from(userItemStates)
    .where(and(eq(userItemStates.userId, auth.userId), eq(userItemStates.itemId, itemId)))
    .limit(1);

  if (existing[0]) {
    await db
      .update(userItemStates)
      .set({
        ...(parsed.data.isSaved !== undefined ? { isSaved: parsed.data.isSaved, savedAt: parsed.data.isSaved ? existing[0].savedAt ?? now : null } : {}),
        ...(parsed.data.isFavorite !== undefined ? { isFavorite: parsed.data.isFavorite } : {}),
        ...(parsed.data.isReadLater !== undefined ? { isReadLater: parsed.data.isReadLater } : {}),
        ...(parsed.data.isRead !== undefined ? { isRead: parsed.data.isRead, readAt: parsed.data.isRead ? now : null } : {}),
        ...(parsed.data.isArchived !== undefined ? { isArchived: parsed.data.isArchived } : {}),
        ...(parsed.data.isHidden !== undefined ? { isHidden: parsed.data.isHidden } : {}),
        ...(parsed.data.feedback !== undefined ? { feedback: parsed.data.feedback } : {}),
        ...(parsed.data.note !== undefined ? { note: parsed.data.note } : {}),
        ...(parsed.data.customTags !== undefined ? { customTags: parsed.data.customTags } : {}),
        ...(parsed.data.collectionIds !== undefined ? { collectionIds: parsed.data.collectionIds } : {}),
        updatedAt: now,
      })
      .where(and(eq(userItemStates.userId, auth.userId), eq(userItemStates.itemId, itemId)));
  } else {
    await db.insert(userItemStates).values({
      userId: auth.userId,
      itemId,
      isSaved: parsed.data.isSaved ?? false,
      isFavorite: parsed.data.isFavorite ?? false,
      isReadLater: parsed.data.isReadLater ?? false,
      isRead: parsed.data.isRead ?? false,
      isArchived: parsed.data.isArchived ?? false,
      isHidden: parsed.data.isHidden ?? false,
      feedback: parsed.data.feedback ?? 0,
      note: parsed.data.note ?? "",
      customTags: parsed.data.customTags ?? [],
      collectionIds: parsed.data.collectionIds ?? [],
      savedAt: parsed.data.isSaved ? now : null,
      readAt: parsed.data.isRead ? now : null,
      updatedAt: now,
    });
  }

  const updated = await db
    .select()
    .from(userItemStates)
    .where(and(eq(userItemStates.userId, auth.userId), eq(userItemStates.itemId, itemId)))
    .limit(1);

  return NextResponse.json({ state: updated[0] });
}
