// The receipt: recent audit events plus the hash-chain check.
//   npm run audit [-- <limit>]
import { client, main, must } from "./lib.ts";

export async function run(args: string[], log: (s: string) => void = console.log): Promise<number> {
  const limit = Math.min(Math.max(Number(args[0]) || 15, 1), 100);
  const c = client("ONECLAW_API_KEY");

  const { events } = must(await c.audit.query({ limit }), "audit events");
  log("time                      actor   action                          resource");
  for (const e of events as Array<typeof events[number] & { timestamp?: string }>) {
    log(`${(e.created_at ?? e.timestamp ?? "").slice(0, 24).padEnd(25)} ${e.actor_type.padEnd(7)} ${e.action.padEnd(31)} ${e.resource_id ?? ""}`);
  }

  const v = await c.audit.verify({ limit: 1000 });
  if (v.error) {
    if (v.meta?.status === 402) must(v, "audit verify");
    log(`\naudit verify unavailable: HTTP ${v.meta?.status} ${v.error.detail ?? v.error.message}`);
    return 0;
  }
  const r = v.data!;
  log(r.chain_valid
    ? `\naudit chain verified: ${r.events_verified}/${r.events_checked} events, hash chain intact`
    : `\naudit chain BROKEN at event ${r.broken_at_event_id}`);
  return r.chain_valid ? 0 : 1;
}

main(import.meta.url, run);
