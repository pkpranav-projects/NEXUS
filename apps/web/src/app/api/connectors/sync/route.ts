import { NextResponse } from "next/server";
import { z } from "zod";
import { syncAllEnabledConnectors, syncConnectorById } from "@nexus/ingestion";
import { getAuthUser, jsonError } from "@/lib/server";

const SyncSchema = z.object({
  connectorId: z.string().optional(),
});

export async function POST(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);
  const body = await req.json().catch(() => ({}));
  const parsed = SyncSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid sync request", 400);

  if (parsed.data.connectorId) {
    try {
      const report = await syncConnectorById(auth.userId, parsed.data.connectorId);
      return NextResponse.json({ reports: [report] });
    } catch (err) {
      return jsonError((err as Error).message, 404);
    }
  }
  const reports = await syncAllEnabledConnectors(auth.userId);
  return NextResponse.json({ reports });
}
