import { NextResponse } from "next/server";
import { ManualConnectorConfigSchema } from "@nexus/shared-types";
import { runManualConnector } from "@nexus/connector-sdk";
import { getAuthUser, jsonError } from "@/lib/server";

export async function POST(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);

  const body = await req.json().catch(() => null);
  const parsed = ManualConnectorConfigSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Invalid manual connector configuration", 400);
  }

  try {
    const result = await runManualConnector(parsed.data, { limit: 6 });
    return NextResponse.json({
      ok: true,
      count: result.items.length,
      warnings: result.warnings,
      preview: result.items,
    });
  } catch (err) {
    return jsonError((err as Error).message, 400);
  }
}
