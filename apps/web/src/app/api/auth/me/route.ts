import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/server";
import { getDbMode } from "@nexus/db";

export async function GET(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) {
    return NextResponse.json({ user: null, dbMode: getDbMode() });
  }
  return NextResponse.json({
    user: {
      id: auth.userId,
      email: auth.email,
      displayName: auth.displayName,
      onboarded: auth.onboarded,
      primaryIntent: auth.primaryIntent,
    },
    dbMode: getDbMode(),
  });
}
