import { test } from "node:test";
import assert from "node:assert/strict";
import { mockApi, capture, VAULT, AGENT, APPROVAL } from "./mock.ts";
import { run } from "../src/approver.ts";

const pending = (target_id: string) => () => [200, { id: APPROVAL, status: "pending", action: "access_request", agent_id: AGENT, target_id }] as [number, unknown];

test("approve: decides, then grants read on exactly that path with an expiry", async () => {
  const calls = mockApi({
    [`GET /v1/approvals/${APPROVAL}`]: pending("prod/db-password"),
    [`POST /v1/approvals/${APPROVAL}/decide`]: () => [200, { id: APPROVAL, status: "approved" }],
    [`POST /v1/vaults/${VAULT}/policies`]: () => [201, { id: "pol-1" }],
  });
  assert.equal(await run(["approve", APPROVAL], capture().log), 0);
  assert.equal(calls.find((c) => c.key.endsWith("/decide"))!.body.decision, "approved");
  const grant = calls.find((c) => c.key.endsWith("/policies"))!.body;
  assert.equal(grant.secret_path_pattern, "prod/db-password");
  assert.equal(grant.principal_id, AGENT);
  assert.deepEqual(grant.permissions, ["read"]);
  assert.ok(Date.parse(grant.expires_at) > Date.now());
});

test("approve: refuses a glob path and grants nothing", async () => {
  const calls = mockApi({ [`GET /v1/approvals/${APPROVAL}`]: pending("prod/**") });
  await assert.rejects(run(["approve", APPROVAL], capture().log), /non-exact path/);
  assert.ok(!calls.some((c) => c.key.endsWith("/decide") || c.key.endsWith("/policies")));
});

test("deny: sends a rejected decision", async () => {
  const calls = mockApi({ [`POST /v1/approvals/${APPROVAL}/decide`]: () => [200, { status: "rejected" }] });
  assert.equal(await run(["deny", APPROVAL, "not today"], capture().log), 0);
  assert.deepEqual(calls.find((c) => c.key.endsWith("/decide"))!.body, { decision: "rejected", reason: "not today" });
});
