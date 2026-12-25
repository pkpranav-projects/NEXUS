import assert from "node:assert/strict";
import test from "node:test";
import { and, eq, isNull, or } from "drizzle-orm";

process.env.NEXUS_PGLITE_MEMORY = "1";

import { closeDb, connectors, getDb, items, spaces, userItemStates, users } from "../database/index.ts";
import { captureUrlForUser, deleteUserAccountAndData, provisionDefaultUserWorkspace } from "../server/ingestion/index.ts";
import { hashPassword } from "../server/security/index.ts";

test("PGlite schema, idempotent capture, user isolation, and account deletion cascade", async () => {
  const db = await getDb();

  await db.insert(users).values([
    { id: "usr_alice", email: "alice@test.local", displayName: "Alice", passwordHash: hashPassword("alicepass1"), onboarded: true },
    { id: "usr_bob", email: "bob@test.local", displayName: "Bob", passwordHash: hashPassword("bobpass123"), onboarded: true },
  ]);

  await provisionDefaultUserWorkspace("usr_alice", "researcher");
  await provisionDefaultUserWorkspace("usr_bob", "developer");

  // Capture private link for Alice with idempotency key
  const first = await captureUrlForUser("usr_alice", {
    url: "https://www.reddit.com/r/LocalLLaMA/comments/abc123/example/?utm_source=share",
    title: "Interesting Local LLM Thread",
    note: "Read tonight",
    tags: ["local-llm", "reddit"],
    client: "extension",
    idempotencyKey: "idem_key_001",
  });
  assert.equal(first.duplicated, false);

  // Retry exact same idempotency key -> no duplicate created!
  const retry = await captureUrlForUser("usr_alice", {
    url: "https://www.reddit.com/r/LocalLLaMA/comments/abc123/example/?utm_source=share",
    title: "Interesting Local LLM Thread",
    client: "extension",
    idempotencyKey: "idem_key_001",
  });
  assert.equal(retry.duplicated, true);
  assert.equal(retry.item.id, first.item.id);

  // User data isolation: Bob must NOT see Alice's private captured item or spaces
  const bobVisibleItems = await db
    .select()
    .from(items)
    .where(or(isNull(items.ownerUserId), eq(items.ownerUserId, "usr_bob")));
  assert.equal(bobVisibleItems.some((it) => it.id === first.item.id), false);

  const bobSpaces = await db.select().from(spaces).where(eq(spaces.userId, "usr_bob"));
  assert.ok(bobSpaces.length >= 1);
  assert.ok(bobSpaces.every((s) => s.userId === "usr_bob"));

  const aliceStates = await db
    .select()
    .from(userItemStates)
    .where(and(eq(userItemStates.userId, "usr_alice"), eq(userItemStates.itemId, first.item.id)));
  assert.equal(aliceStates.length, 1);
  assert.equal(aliceStates[0]!.isSaved, true);

  // Account deletion cascades cleanly
  await deleteUserAccountAndData("usr_alice");
  const aliceAfter = await db.select().from(users).where(eq(users.id, "usr_alice"));
  assert.equal(aliceAfter.length, 0);
  const aliceConnsAfter = await db.select().from(connectors).where(eq(connectors.userId, "usr_alice"));
  assert.equal(aliceConnsAfter.length, 0);

  await closeDb();
});
