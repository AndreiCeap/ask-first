// The agent: wants one sensitive secret, but asks a human first.
//   npm run agent                        -> 403, files an approval request, exits 2
//   npm run agent -- --approval <id>     -> reads the secret only if a human approved
import { client, env, main, must, uuid, SECRET_PATH } from "./lib.ts";

export async function run(args: string[], log: (s: string) => void = console.log): Promise<number> {
  const vault = uuid(env("ONECLAW_VAULT_ID"), "ONECLAW_VAULT_ID");
  const flag = args.indexOf("--approval");
  const approvalId = flag >= 0 ? uuid(args[flag + 1], "--approval") : undefined;
  const c = client("ONECLAW_AGENT_API_KEY");

  if (approvalId) {
    const { status } = must(await c.approvals.getStatus(approvalId), "approval status");
    if (status === "pending") {
      log(`approval ${approvalId} is still pending. Re-run after a human decides.`);
      return 2;
    }
    if (status !== "approved") {
      log(`approval ${approvalId} was ${status}. Not reading ${SECRET_PATH}. Stopping cleanly.`);
      return 0;
    }
    log(`approval ${approvalId} approved by a human.`);
  }

  const res = await c.secrets.get(vault, SECRET_PATH);
  if (!res.error) {
    log(`read ${SECRET_PATH}: ok, ${res.data!.value.length} chars (value never printed)`);
    return 0;
  }
  // Only a plain first-run 403 leads to asking; anything else is a real error.
  if (approvalId || res.meta?.status !== 403) must(res, `read ${SECRET_PATH}`);

  log(`read ${SECRET_PATH}: 403 (no policy). Asking a human first.`);
  const approval = must(
    await c.approvals.request({
      action: "access_request",
      target_type: "secret",
      target_id: SECRET_PATH,
      summary: { title: `Read ${SECRET_PATH}`, body: "ask-first agent needs this secret for one task." },
      payload: { vault_id: vault, path: SECRET_PATH, permissions: ["read"] },
      reason: "one-off read of a sensitive secret",
    }),
    "request approval",
  );
  log(`approval requested: ${approval.id}`);
  log(`re-run after a human decides:  npm run agent -- --approval ${approval.id}`);
  return 2;
}

main(import.meta.url, run);
