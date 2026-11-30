// The human: lists pending requests and approves or denies one.
//   npm run approver -- list
//   npm run approver -- approve <id>     -> decide + 10-minute read policy on that one path
//   npm run approver -- deny <id> [reason]
import { client, env, main, must, uuid } from "./lib.ts";

const GRANT_MINUTES = 10;
const EXACT_PATH = /^[A-Za-z0-9_.-]+(\/[A-Za-z0-9_.-]+)*$/; // no globs: grant exactly one secret

// The SDK's typed shape and the live API differ slightly; read both spellings.
type Approval = {
  id: string; status: string; action?: string; created_at?: string;
  agent_id?: string | null; requester_id?: string; target_id?: string; secret_path?: string;
};

export async function run(args: string[], log: (s: string) => void = console.log): Promise<number> {
  const [cmd, rawId, ...rest] = args;
  const c = client("ONECLAW_API_KEY");

  if (cmd === "list") {
    const { approvals } = must(await c.approvals.list("pending"), "list approvals") as { approvals: Approval[] };
    if (!approvals.length) log("no pending approvals");
    for (const a of approvals) log(`${a.id}  ${a.action ?? "?"}  ${a.target_id ?? a.secret_path ?? "?"}  ${a.created_at ?? ""}`);
    return 0;
  }
  if (cmd !== "approve" && cmd !== "deny") {
    log("usage: approver list | approve <id> | deny <id> [reason]");
    return 1;
  }

  const id = uuid(rawId, "approval id");
  if (cmd === "deny") {
    must(await c.approvals.decide(id, "rejected", { reason: rest.join(" ") || "denied from terminal" }), "deny");
    log(`denied ${id}`);
    return 0;
  }

  // The request body is agent-written: re-check it before granting anything.
  const a = must(await c.approvals.check(id), "load approval") as unknown as Approval;
  const path = a.target_id ?? a.secret_path ?? "";
  const agentId = uuid(a.agent_id ?? a.requester_id, "approval agent id");
  if (a.status !== "pending") throw new Error(`approval ${id} is ${a.status}, not pending`);
  if (a.action && a.action !== "access_request") throw new Error(`approval ${id} is a ${a.action}, not an access_request`);
  if (!EXACT_PATH.test(path)) throw new Error(`refusing to grant non-exact path ${JSON.stringify(path)}`);

  const vault = uuid(env("ONECLAW_VAULT_ID"), "ONECLAW_VAULT_ID"); // the human's vault, not the agent's claim
  must(await c.approvals.decide(id, "approved", { reason: `read ${path} for ${GRANT_MINUTES} min` }), "approve");
  const expires = new Date(Date.now() + GRANT_MINUTES * 60_000).toISOString();
  const policy = must(
    await c.access.grantAgent(vault, agentId, ["read"], { secretPathPattern: path, expires_at: expires }),
    "grant read policy",
  );
  log(`approved ${id}: agent ${agentId} may read ${path} until ${expires} (policy ${policy.id})`);
  return 0;
}

main(import.meta.url, run);
