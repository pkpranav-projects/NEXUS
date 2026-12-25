import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, users } from "@nexus/db";
import { checkRateLimit, SESSION_COOKIE_NAME, signSessionToken, verifyPassword } from "@nexus/security";
import { jsonError, sessionCookieOptions } from "@/lib/server";

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  if (!checkRateLimit(`login:${ip}`, 25, 60_000).allowed) {
    return jsonError("Too many login attempts. Please wait a minute.", 429);
  }
  const body = await req.json().catch(() => null);
  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) return jsonError("Please enter a valid email and password.", 400);

  const email = parsed.data.email.trim().toLowerCase();
  const db = await getDb();
  const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
  const user = rows[0];
  if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
    return jsonError("Invalid email or password.", 401);
  }

  const token = signSessionToken(user.id);
  const res = NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      onboarded: user.onboarded,
      primaryIntent: user.primaryIntent,
    },
  });
  res.cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions(req));
  return res;
}
