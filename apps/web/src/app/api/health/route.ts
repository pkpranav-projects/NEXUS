import { NextResponse } from "next/server";
import { getDbMode } from "@nexus/db";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "nexus-web",
    version: "0.1.0",
    dbMode: getDbMode(),
    timestamp: new Date().toISOString(),
  });
}
