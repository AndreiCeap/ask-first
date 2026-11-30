import { test } from "node:test";
import assert from "node:assert/strict";
import { mockApi, capture } from "./mock.ts";
import { run } from "../src/audit.ts";

const events = () => [200, { count: 1, events: [{ id: "e1", action: "secret.read", actor_type: "agent", resource_id: "prod/db-password", created_at: "2026-11-30T12:00:00Z" }] }] as [number, unknown];

test("prints events and a verified chain", async () => {
  mockApi({
    "GET /v1/audit/events": events,
    "GET /v1/audit/verify": () => [200, { chain_valid: true, events_verified: 42, events_checked: 42, scheme: {} }],
  });
  const out = capture();
  assert.equal(await run([], out.log), 0);
  assert.match(out.text(), /secret\.read/);
  assert.match(out.text(), /audit chain verified: 42\/42/);
});

test("a broken chain exits 1", async () => {
  mockApi({
    "GET /v1/audit/events": events,
    "GET /v1/audit/verify": () => [200, { chain_valid: false, events_verified: 3, events_checked: 9, broken_at_event_id: "e4", scheme: {} }],
  });
  const out = capture();
  assert.equal(await run([], out.log), 1);
  assert.match(out.text(), /BROKEN at event e4/);
});

test("verify not on this tier: still shows events", async () => {
  mockApi({ "GET /v1/audit/events": events, "GET /v1/audit/verify": () => [403, { detail: "tier" }] });
  const out = capture();
  assert.equal(await run([], out.log), 0);
  assert.match(out.text(), /verify unavailable: HTTP 403/);
});
