import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, users } from "@nexus/db";
import { hashPassword, SESSION_COOKIE_NAME, signSessionToken, checkRateLimit } from "@nexus/security";
import { provisionDefaultUserWorkspace } from "@nexus/ingestion";
import { jsonError, sessionCookieOptions } from "@/lib/server";

const RegisterSchema = z.object({
  email: z.string().email().max(180),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  displayName: z.string().trim().min(1).max(80).optional(),
});

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  if (!checkRateLimit(`reg:${ip}`, 15, 60_000).allowed) {
    return jsonError("Too many registration attempts. Please try again shortly.", 429);
  }
  const body = await req.json().catch(() => null);
  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Invalid input", 400);
  }

  const email = parsed.data.email.trim().toLowerCase();
  const db = await getDb();
  const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing[0]) {
    return jsonError("An account with this email already exists.", 409);
  }

  const userId = `usr_${crypto.randomUUID().slice(0, 16)}`;
  const displayName = parsed.data.displayName || email.split("@")[0] || "Nexus User";
  await db.insert(users).values({
    id: userId,
    email,
    displayName,
    passwordHash: hashPassword(parsed.data.password),
    onboarded: false,
    preferences: {},
  });

  await provisionDefaultUserWorkspace(userId, "builder");

  const token = signSessionToken(userId);
  const res = NextResponse.json(
    { user: { id: userId, email, displayName, onboarded: false, primaryIntent: null } },
    { status: 201 }
  );
  res.cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions(req));
  return res;
}
