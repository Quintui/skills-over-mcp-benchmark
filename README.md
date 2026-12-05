# Skills over MCP, measured

On 24 November 2026 Anthropic shipped skills over MCP: an MCP server can now ship a playbook (`SKILL.md`) next to its tools, and Claude loads it only when a task needs it. This repo measures what that changes.

One fictional support desk, seven tickets, one playbook. The same MCP server ships that playbook in different ways, and a script scores what Claude actually did against the playbook.

## Results

357 scored runs in interactive Claude Code 2.1.332 (30 November 2026), one fresh session per ticket. "Tickets right" means every check for that ticket passed.

### One playbook

| Setup | Sonnet 5.5 | Haiku 5.5 |
| --- | --- | --- |
| Tools only, no playbook | 3/21 | 3/21 |
| Playbook in the server's `instructions` | 21/21 | 35/35 |
| Skill over MCP (`SKILL.md` + one reference file) | 21/21 | 30/35 |
| The same skill installed locally in `.claude/skills` | 21/21 | 20/21 |
| Skill over MCP, everything in `SKILL.md` | not run | 35/35 |

- Claude loaded the server's skill by itself in every skill run. The prompt never mentions it.
- With Sonnet 5.5, all three ways of shipping the playbook scored the same.
- With Haiku 5.5, every miss in a skill setup was the customer email. In all of them Haiku sent the email before reading `references/templates.md`, or never read it. Moving the templates into `SKILL.md` removed the misses.
- A skill was not cheaper here. Per ticket on Sonnet 5.5: 16.5 s against 15.3 s for instructions, and about 262k input tokens against 256k.
- On the order-status ticket, which does not need the refund playbook, both models still loaded the refund skill every time (19 of 19 runs across the single-skill setups).

### Ten playbooks

The server ships ten playbooks. Only one fits each ticket.

| Setup | Sonnet 5.5 | Haiku 5.5 |
| --- | --- | --- |
| Ten playbooks in `instructions`, alphabetical | 3/21 | 3/21 |
| Ten playbooks in `instructions`, refund playbook first | 21/21 | 21/21 |
| Ten skills over MCP | 21/21 | 19/21 |

- Claude Code keeps the first 4,096 characters of a server's `instructions` and drops the rest. The ten playbooks are 11,714 characters, so only five reached the model and the refund playbook was not one of them. That setup scored the same as having no playbook.
- The limit is documented: `CLAUDE_CODE_MAX_MCP_DESCRIPTION_LENGTH`, default 4096 (2,048 before v2.1.296). A user can raise it on their own machine. A server author cannot.
- With ten skills, Claude loaded the right one in 42 of 42 runs and never loaded a second one. The order-status ticket loaded `delivery-chase`, not `refund-desk`.
- Ten listed skills added about 860 tokens to the starting context, against about 300 for one.

### Cost and time per ticket

Average per ticket. Cost is the session total Claude Code records at API list prices (the runs themselves were on a Max plan).

| Setup | Sonnet 5.5 | Haiku 5.5 |
| --- | --- | --- |
| Tools only, no playbook | 7.2¢ · 13.4 s | 0.54¢ · 14.1 s |
| Playbook in `instructions` | 8.0¢ · 15.3 s | 0.55¢ · 15.1 s |
| Skill over MCP (two files) | 8.7¢ · 16.5 s | 0.63¢ · 17.5 s |
| Same skill, installed locally | 8.5¢ · 15.7 s | 0.60¢ · 16.9 s |
| Skill over MCP, one file | not run | 0.60¢ · 16.1 s |
| Ten playbooks in `instructions` (cut off) | 7.6¢ · 13.2 s | 0.55¢ · 14.6 s |
| Ten skills over MCP | 8.7¢ · 15.9 s | 0.63¢ · 17.2 s |

- A skill cost about 9% more than instructions on Sonnet 5.5 and about 15% more on Haiku 5.5, and took 8% and 16% longer.
- Most of the cost is Claude Code re-reading its own baseline context (about 34k tokens) on every step. The playbook is about 1,300 tokens, so loading it on demand cannot save much at this size.
- On the order-status ticket with one skill, Sonnet 5.5 took 12.3 s and 7.5¢ against 8.3 s and 5.8¢ for instructions, because it loaded the refund skill it did not need. With ten skills it took 8.5 s and 6.2¢.
- Cost per correct ticket is where the cut-off shows: 53¢ for ten playbooks in `instructions` on Sonnet 5.5, against 8.7¢ for ten skills.

## What is measured

Each run has two records:

- `desk.jsonl`: the server's own log of every tool call. Scoring uses only this.
- `transcript.jsonl`: Claude Code's session transcript. Tokens, time and skill loads come from here.

Checks per ticket (5 or 6 for a refund ticket, 2 for the status ticket):

1. Looked up the order, the customer and past refunds before acting.
2. Took the outcome the playbook requires (replacement, refund with the right amount, method and code, or escalation to the right queue).
3. Took no other money or escalation action.
4. Checked stock first, where the playbook requires it.
5. Left the order note in the exact required format.
6. Sent one customer email, last, with the right template and exactly the right variables.

## Limits

- One domain, one playbook author, seven tickets, 3 to 5 repeats per ticket. Small samples.
- Two models. Opus 5.5 and Fable 5.2 were not run.
- The tools-only setup is a baseline, not a fair fight: without the playbook Claude cannot know the policy. It mostly escalated or asked.
- The always-loading result on the status ticket depends on how the skill's description is worded.
- Time and context include this machine's Claude Code baseline (about 34k tokens). Sessions ran six at a time.
- Skills over MCP are in beta. They do not load in `claude -p`, the Agent SDK or the API, so every run is an interactive session driven through tmux.
- Claude Code ran in auto mode with `mcp__desk__*` pre-allowed. Without that rule, auto mode blocked the refund call.

## Run it

Needs Claude Code 2.1.332 or later on a Pro, Max or Ultra login, Node 22 and tmux.

```bash
npm install
node harness/run.mjs --batch main --model claude-sonnet-5-5 --reps 3 \
  --arms tools,instructions,skill,local-skill,instructions-10,instructions-10-first,skill-10
node harness/score.mjs --batch main --model claude-sonnet-5-5
```

Runs are resumable: a run with a `meta.json` is skipped.

## Layout

- `server/desk.mjs`: the MCP server. `DESK_ARM` picks how the playbook ships.
- `skills/`: the refund playbook as a skill. `skills-inline/` is the one-file version. `skills-scale/` has ten playbooks.
- `harness/tickets.mjs`: the tickets, the expected outcomes and the setups.
- `harness/run.mjs`: starts Claude Code in tmux, sends one ticket, waits for the turn to end.
- `harness/score.mjs`: scores a batch and writes `results.json`.
- `runs/`: raw results, one folder per run with the server's tool-call log (`desk.jsonl`) and `meta.json`. Each model's `results.json` has every run's checks, skill loads, time, tokens and cost. The Claude Code transcripts are not published because they contain account and machine details, so re-running `score.mjs` on this data keeps the checks but loses time, tokens and skill loads.
- `results-chart.html`: the headline results as a chart.
