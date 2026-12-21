# arra-relic

An arra plugin that brings relic5 session history into arra, into ONE
private space:

- relic5 **sessions** become **traces** (one per session, keyed by session id), through `host.traces.put` and
  `host.traces.adopt`.
- relic5 **memory notes** become **documents** of type `memory`, through `host.documents.put`. A rewritten note is a new
  version that supersedes the old one.

Nothing is ever deleted. A session's first prompt, `name`, `display_title`, `reading`, `asked` and `resume` never reach arra:
a trace is called by the session's custom title, or by a placeholder.

## Privacy and threat model

The private space is a **logical boundary, not encryption**. Anyone with disk or admin access to the machine can read it: the
sqlite file, backups, any other plugin installed on the same server (the plugin SDK is a contract, not a sandbox). So can
anyone who holds the space token in Studio.

- Enable this plugin only on a machine you control. It refuses to run unless the machine opts in through the environment
  (`ARRA_RELIC_SPACE`, below).
- It never reads, stores or forwards a token.
- Typing the private-space token into Studio stores it in that browser profile. Never do that on a machine you do not
  control.
- Results, logs and settings carry ids and counts only. `sample: true` (dry runs only) returns up to five redacted titles;
  they land in whatever transcript called the tool.
- Text is redacted before it is stored: tokens, URL credentials, webhook URLs, tailnet addresses and home paths.

## Requirements

- Plugin SDK `0.3.0` or newer (`host.traces`, `host.documents.put` with `supersedes` and `vectors:false`). On an older server
  the plugin is refused at load and the Plugins page says why.
- A reachable relic5 hub (read-only `GET`s; no authentication is sent).
- Environment on the arra server:
  - `ORACLE_PRIVATE_SPACES` lists the space (default name `relic`).
  - `ORACLE_TENANT_TOKENS` has the space's **own** entry. A `*` entry does not count.
  - `ARRA_RELIC_SPACE` equals the space: the machine opt-in.
  - Optional: `ARRA_RELIC_ALLOW_TAILNET=1`, only when `relicUrl` is a tailnet address.
  - Optional: `ARRA_RELIC_VECTORS=1`, only if you ever want memory vectors.

## Setup and run order

1. Install and enable the plugin, set the environment, restart the server.
2. Set `adoptBefore` to the last run of the older tool that wrote session traces into the default space (an ISO time). An
   adopt apply refuses until it is set.
3. In order, each as a dry run first, then `apply: true`, repeating while `remaining > 0`:
   `status`, `adopt`, `sync_sessions`, `sync_memory`.

### From the API

```sh
curl -sS -H "Authorization: Bearer $ARRA_API_KEY" \
  -H "X-Oracle-Tenant: relic" -H "X-Oracle-Tenant-Token: $RELIC_SPACE_TOKEN" \
  -H "Content-Type: application/json" -X POST \
  http://127.0.0.1:47778/api/plugins/relic/sessions/sync -d '{"apply":false}'
```

The `Authorization` header is needed only when `ARRA_API_KEY` is set. Send input as a JSON body, never in the query string.

| Route | Input |
|---|---|
| `GET /api/plugins/relic/status` | none |
| `POST /api/plugins/relic/adopt` | `apply`, `limit`, `sessionIds`, `acceptMissing`, `sample` |
| `POST /api/plugins/relic/sessions/sync` | `apply`, `limit`, `since`, `until`, `sample` |
| `POST /api/plugins/relic/memory/sync` | `apply`, `limit`, `sample` |

`apply` writes only when it is exactly `true`. `since` and `until` take an ISO time or `YYYY-MM-DD` (a Bangkok day, as relic5
reads it). Unknown keys are a 400.

### From MCP

The `oracle_relic` tool is **stdio only** (`remote: false`): it is never listed or served on `/mcp`. Start the arra stdio MCP
server with `ORACLE_TENANT_TOKEN` set and call it with `tenant: "<the space>"` and `action` =
`status | adopt | sync_sessions | sync_memory`. Otherwise use the HTTP routes.

## What each action does

- **status**: read-only. Whether the guards pass (`spaceOk`, else a `reason`), relic5 reachability, and counts.
- **adopt**: moves the older tool's unowned default-space session traces into the private space, keeping their ids. Only rows
  last written before `adoptBefore` move; a row that is linked, ambiguous or taken is refused and stays where it is
  (`leftInDefault`). A batch where more than 10 % of the expected rows are missing stops with a 409 unless `acceptMissing`. Known limit: core matches rows by session id, project and an empty owner, so an agent's own
  session trace of the same id and project, written before `adoptBefore`, can be moved too. Only a full run (no `sessionIds`)
  can mark adopt done.
- **sync_sessions**: Claude main sessions of the configured repo, oldest first, written as traces in batches of 25. A
  watermark makes the next call start where this one stopped, re-reading the last 48 hours so a late-indexed session is not missed. Sessions in that overlap that are already in the space are skipped before `limit` applies (`skippedSettled`), so repeated calls always reach newer sessions. A session that fails three calls in a row is set aside (`stuck`). Each call makes two reads: forward from the watermark, which alone decides how far the watermark moves, and the 48-hour overlap before it, which only adds late-indexed sessions. If relic5 cannot fit the overlap in one 500-row page, it is cut or refused, and the call says so with `lookbackSkipped: true`; the forward read still runs, so new sessions are never starved. To re-read a skipped overlap, call once with an explicit `since`.
  Known limits: a call that reports `lookbackSkipped` did not re-read the whole overlap; a session indexed more than 48 hours after the watermark passed its end time is never read, and an already stored session whose content changed after its end time fell behind the watermark is not written again.
- **sync_memory**: notes of the configured projects and types. User and note types are off by default. Each note is keyed by
  project and file name; a rewrite supersedes the previous version.

One call fits the route's 120 s: nothing new starts after 75 s, and the call says `stoppedEarly` and leaves `remaining`.

## Settings (20)

| Key | Default | Meaning |
|---|---|---|
| `space` | `relic` | The private space everything goes into. Must be in `ORACLE_PRIVATE_SPACES` and equal `ARRA_RELIC_SPACE`. Never `default` or `*`. |
| `relicUrl` | loopback, port 8795 | relic5 hub base URL. Loopback only, unless `ARRA_RELIC_ALLOW_TAILNET=1` also allows a tailnet address. No credentials, path or query. |
| `requestTimeoutMs` | 20000 | Timeout of one relic5 request (1000 to 60000). |
| `traceProject` | the arra repo | Project name stored on traces and documents. |
| `repoKey` | the arra repo key | A relic5 repo key counts as ours when it ends with this, or with this plus `-wt-…`, `-agents-…` or `--claude-worktrees-…` (exact; a sibling such as `<repo>-oracle` is not ours). |
| `repoMark` | the arra repo name | Repo name used to filter the session list and to shorten file paths. |
| `titleFallback` | `session {id8} · {date}` | Trace title when a session has no custom title. |
| `keepFoundFiles` | `true` | Store a session's edited files (repo-relative) on its trace. |
| `countSubagents` | `true` | Count subagents in the trace's agent count. |
| `sessionHome` | empty | Optional relic5 home filter; empty = all. |
| `syncLimit` | 100 | Sessions per sync call (1 to 200). |
| `adoptLimit` | 200 | Sessions per adopt call (1 to 500). |
| `adoptRelated` | `false` | Adopt also moves a sibling repo's legacy session traces (repo key merely contains `repoKey`, such as `<repo>-oracle`) out of default. Sync never reads a sibling repo. |
| `adoptBefore` | empty | ISO time. Required for adopt apply. A future value is clamped to now. |
| `memory` | `true` | Bring memory notes in. |
| `memoryProjects` | the arra project | Comma list of relic5 memory projects (exact match). |
| `memoryTypes` | `feedback,project,reference` | Comma list of note types to bring in. |
| `memoryExclude` | empty | Comma list of note uids or file names never to bring in. |
| `memoryVectors` | `false` | Queue vector embedding. Also needs `ARRA_RELIC_VECTORS=1`; text may then go to the embedding provider and the shared vector store. |
| `memoryLimit` | 100 | Notes per memory sync call (1 to 200). |

## Errors

`{ ok: false, status, error }`, with `error` starting with the status and never containing the space, a token, the hub address
or any note or session text.

| Status | Meaning |
|---|---|
| 400 | Bad input or settings, or `adoptBefore` missing for an adopt apply. |
| 409 | A guard (private space, opt-in, active space, bound space), adopt not done, a safety stop, a busy lock, or vectors without the env opt-in. |
| 502 | relic5 failed (status, content type, redirect, size or timeout). |
| 503 | The server's SDK lacks a feature this plugin needs. There is no REST fallback. |

## Development

```sh
bun install
bunx tsc --noEmit && bun test --isolate
```

Every file is at most 250 lines. The plugin imports types only from `./sdk.d.ts`, a copy of the SDK's published type file;
nothing imports from core. There is no Studio page in this version.

## Licence

See `LICENSE` once the maintainers add one.
