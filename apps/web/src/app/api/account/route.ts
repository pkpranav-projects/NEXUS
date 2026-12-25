import { NextResponse } from "next/server";
import { deleteUserAccountAndData } from "@nexus/ingestion";
import { SESSION_COOKIE_NAME } from "@nexus/security";
import { getAuthUser, jsonError } from "@/lib/server";

export async function DELETE(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);
  if (!auth.scopes.includes("admin")) {
    return jsonError("Account deletion requires a session or admin scope.", 403);
  }
  await deleteUserAccountAndData(auth.userId);
  const res = NextResponse.json({ deleted: true });
  res.cookies.set(SESSION_COOKIE_NAME, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return res;
}
