import { test } from "node:test";
import assert from "node:assert/strict";
import { mockApi, capture, VAULT, APPROVAL } from "./mock.ts";
import { run } from "../src/agent.ts";
import { ApiError } from "../src/lib.ts";

const SECRET = `GET /v1/vaults/${VAULT}/secrets/prod/db-password`;
const VALUE = "hunter2-super-secret";

test("first run: 403 -> files an access_request and stops without reading", async () => {
  const calls = mockApi({
    [SECRET]: () => [403, { detail: "no policy" }],
    "POST /v1/approvals/request": () => [201, { id: APPROVAL, status: "pending" }],
  });
  const out = capture();
  assert.equal(await run([], out.log), 2);
  const req = calls.find((c) => c.key === "POST /v1/approvals/request")!;
  assert.equal(req.body.action, "access_request");
  assert.equal(req.body.target_id, "prod/db-password");
  assert.match(out.text(), new RegExp(APPROVAL));
});

test("denied: exits cleanly and never asks for the secret", async () => {
  const calls = mockApi({ [`GET /v1/approvals/${APPROVAL}/status`]: () => [200, { status: "rejected" }] });
  const out = capture();
  assert.equal(await run(["--approval", APPROVAL], out.log), 0);
  assert.ok(!calls.some((c) => c.key === SECRET));
  assert.match(out.text(), /rejected/);
});

test("approved: reads the secret but prints only its length", async () => {
  mockApi({
    [`GET /v1/approvals/${APPROVAL}/status`]: () => [200, { status: "approved" }],
    [SECRET]: () => [200, { value: VALUE }],
  });
  const out = capture();
  assert.equal(await run(["--approval", APPROVAL], out.log), 0);
  assert.match(out.text(), new RegExp(`ok, ${VALUE.length} chars`));
  assert.ok(!out.text().includes(VALUE));
});

test("402 stops with a clear error and no retry", async () => {
  const calls = mockApi({ [SECRET]: () => [402, { detail: "quota" }] });
  await assert.rejects(run([], capture().log), (e: ApiError) => e.status === 402);
  assert.equal(calls.filter((c) => c.key === SECRET).length, 1);
});

test("rejects a non-UUID approval id before any call", async () => {
  const calls = mockApi({});
  await assert.rejects(run(["--approval", "../../admin"], capture().log), /UUID/);
  assert.equal(calls.length, 0);
});
