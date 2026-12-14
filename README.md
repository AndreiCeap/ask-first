# ask-first

> **Threat:** an AI agent quietly reads a production secret. **Result:** 403 until a human approves one path for 10 minutes, and every step lands in a hash-chained audit log.

**An AI agent that has to ask a human before it can read a sensitive secret.** It is built on [1Claw](https://1claw.co).

![ask-first demo: deny, then approve, then the verified audit chain](docs/demo.gif)

The agent wants `prod/db-password`, but it has no policy for it. 1Claw denies the read, so the agent files an approval request and stops. A human approves or denies the request from the terminal:

- **Denied:** the agent exits cleanly and never sees the secret.
- **Approved:** the agent may read that one path for 10 minutes, and it prints only the value's length.

Afterwards, 1Claw's tamper-evident audit log shows the whole exchange, and its hash chain is verified.

## How 1Claw is used

| 1Claw feature | File | Endpoint / SDK call |
|---|---|---|
| Deny-by-default vault access (agent key, no policy on `prod/**`) | `src/agent.ts` | `GET /v1/vaults/:id/secrets/prod/db-password` → 403 (`client.secrets.get`) |
| Agent asks a human (human in the loop) | `src/agent.ts` | `POST /v1/approvals/request` with `action: "access_request"` (`client.approvals.request`) |
| Agent checks the decision once (no polling loop) | `src/agent.ts` | `GET /v1/approvals/:id/status` (`client.approvals.getStatus`) |
| Human lists and decides | `src/approver.ts` | `GET /v1/approvals`, `GET /v1/approvals/:id`, `POST /v1/approvals/:id/decide` |
| Time-boxed, single-path grant on approval | `src/approver.ts` | `POST /v1/vaults/:id/policies` with exact `secret_path_pattern` and `expires_at` = now + 10 min (`client.access.grantAgent`) |
| Just-in-time secret read, value never printed | `src/agent.ts` | `GET /v1/vaults/:id/secrets/*path` |
| Audit trail | `src/audit.ts` | `GET /v1/audit/events` (`client.audit.query`) |
| Tamper-evident hash-chain check | `src/audit.ts` | `GET /v1/audit/verify` (`client.audit.verify`) |

Everything goes through the official TypeScript SDK, [`@1claw/sdk`](https://www.npmjs.com/package/@1claw/sdk).

## Setup

You need Node 22.18 or newer, a 1Claw account and the CLI (`npm i -g @1claw/cli`).

```bash
1claw login
1claw vault create ask-first-demo                 # note the vault ID
1claw secret set prod/db-password --vault <VAULT_ID> --type password --stdin   # type the value, then Ctrl-D
1claw agent create ask-first-agent --token-ttl 300 --vault-ids <VAULT_ID>     # note the ocv_ key, shown once
```

Do **not** create a policy for the agent. Getting no access by default is the point of the demo.

Then:

```bash
npm install
cp .env.example .env      # fill in the vault ID, the agent key (ocv_) and your personal key (1ck_)
```

`.env` is git-ignored. The approver and audit scripts use your personal `1ck_` key. Only the agent uses the `ocv_` key.

## Demo

Video: https://youtu.be/BQZvgrHDoTM

To re-record it: `vhs docs/demo.tape` (needs [VHS](https://github.com/charmbracelet/vhs) and a filled-in `.env`).

```bash
npm run agent                                   # 403 -> "approval requested: <id>", exit 2
npm run approver -- list                        # the human sees the pending request
npm run approver -- deny <id> "not today"       # ...or: npm run approver -- approve <id>
npm run agent -- --approval <id>                # denied -> stops cleanly | approved -> "ok, 24 chars"
npm run audit                                   # event table + "audit chain verified: N/N events"
```

When you approve, the approver first checks the request. It refuses glob paths and non-`access_request` actions, and it uses its own vault ID rather than the one the agent sent. Only then does it decide the request and create a read policy for that one path, which expires after 10 minutes. The agent never gets broader access.

## Tests

```bash
npm run build    # tsc --noEmit
npm test         # mocked HTTP, no API calls: deny, approve, value never printed, 402 stops, glob refused, broken chain
npm run smoke    # ONECLAW_SMOKE=1: one live round trip (agent asks -> human lists -> deny), about 7 API calls
```

A `402` (quota or payment) stops the program with a clear message and is never retried.

## License

MIT
