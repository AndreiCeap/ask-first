// The one live test (ONECLAW_SMOKE=1, real keys in .env). About 7 API calls.
// Files a real access_request, sees it as the human, then denies it so nothing is granted.
import { test } from "node:test";
import assert from "node:assert/strict";
import { run as agent } from "../src/agent.ts";
import { run as approver } from "../src/approver.ts";

test("live: agent asks, human sees and denies", { skip: process.env.ONECLAW_SMOKE !== "1" }, async () => {
  const lines: string[] = [];
  assert.equal(await agent([], (s) => lines.push(s)), 2, lines.join("\n"));
  const id = lines.join("\n").match(/approval requested: (\S+)/)![1];
  const listed: string[] = [];
  await approver(["list"], (s) => listed.push(s));
  assert.ok(listed.some((l) => l.startsWith(id)), `pending list should contain ${id}`);
  assert.equal(await approver(["deny", id, "smoke test"], () => {}), 0);
  assert.equal(await agent(["--approval", id], () => {}), 0);
});
