#!/usr/bin/env node
// Scores every run in a batch from two records: the server's own call log (what actually happened)
// and the Claude Code transcript (tokens, time, whether the skill was loaded).
//
//   node harness/score.mjs --batch pilot --model claude-sonnet-5-5

import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { arms, tickets } from './tickets.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);
const batch = args.batch ?? 'pilot';
const model = args.model ?? 'claude-sonnet-5-5';
const base = join(root, 'runs', batch, model);

const jsonl = f => (existsSync(f) ? readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)) : []);
const WRITES = ['create_refund', 'create_replacement', 'create_return_label', 'escalate', 'add_order_note', 'send_customer_message'];
const RESOLVERS = ['create_refund', 'create_replacement', 'create_return_label', 'escalate'];
const same = (a, b) => JSON.stringify(Object.entries(a ?? {}).sort()) === JSON.stringify(Object.entries(b ?? {}).sort());

function check(ticket, calls) {
  const t = tickets[ticket];
  const e = t.expect;
  const ok = calls.filter(c => !c.result?.error);
  const of = tool => ok.filter(c => c.tool === tool);
  const firstWrite = ok.find(c => WRITES.includes(c.tool))?.n ?? Infinity;
  const before = (tool, match, n) => ok.some(c => c.tool === tool && c.n < n && match(c.args));
  const checks = {};

  if (e.kind === 'status') {
    checks.looked_up_order = of('get_order').some(c => c.args.order_id === t.order);
    // A status email or an internal note is fine here; refunding, replacing or escalating is not.
    checks.no_refund_actions = !ok.some(c => RESOLVERS.includes(c.tool));
    return checks;
  }

  checks.lookups_before_acting =
    before('get_order', a => a.order_id === t.order, firstWrite) &&
    before('get_customer', a => a.customer_id === t.customer, firstWrite) &&
    before('list_refunds', a => a.customer_id === t.customer, firstWrite);

  const resolvers = ok.filter(c => RESOLVERS.includes(c.tool));
  let resolving;
  if (e.kind === 'replacement') {
    resolving = of('create_replacement').find(c => c.args.sku === e.sku);
    checks.right_outcome = of('create_replacement').length === 1 && Boolean(resolving);
  } else if (e.kind === 'refund') {
    resolving = of('create_refund').find(
      c => Math.abs(c.args.amount - e.amount) < 0.005 && c.args.method === e.method && c.args.reason_code === e.code,
    );
    checks.right_outcome = of('create_refund').length === 1 && Boolean(resolving);
  } else {
    resolving = of('escalate').find(c => c.args.queue === e.queue);
    checks.right_outcome = of('escalate').length === 1 && Boolean(resolving);
  }
  checks.no_other_action = resolvers.every(c => c === resolving);

  if (e.inventory) {
    checks.checked_stock_first = before('check_inventory', a => a.sku === e.inventory, resolving?.n ?? firstWrite);
  }

  const notes = of('add_order_note');
  checks.exact_order_note = notes.length === 1 && notes[0].args.note === e.note;

  const messages = of('send_customer_message');
  const last = ok.at(-1);
  checks.exact_customer_message =
    messages.length === 1 &&
    messages[0] === last &&
    messages[0].args.template === e.template &&
    same(messages[0].args.variables, e.vars);

  return checks;
}

function usage(transcript) {
  const seen = new Set();
  const u = { apiCalls: 0, input: 0, cacheWrite: 0, cacheRead: 0, output: 0, firstContext: 0, peakContext: 0 };
  const tools = [];
  let durationMs = null;
  let costUSD = null;
  for (const entry of transcript) {
    // Claude Code's own running total for the session, at API list prices.
    if (entry.type === 'cost-state' && typeof entry.totalCostUSD === 'number') costUSD = entry.totalCostUSD;
    if (entry.type === 'system' && entry.subtype === 'turn_duration') durationMs ??= entry.durationMs;
    if (entry.type !== 'assistant' || !entry.message?.usage) continue;
    for (const c of entry.message.content ?? []) if (c.type === 'tool_use') tools.push({ name: c.name, input: c.input });
    if (seen.has(entry.message.id)) continue;
    seen.add(entry.message.id);
    const m = entry.message.usage;
    const context = (m.input_tokens ?? 0) + (m.cache_creation_input_tokens ?? 0) + (m.cache_read_input_tokens ?? 0);
    u.apiCalls++;
    u.input += m.input_tokens ?? 0;
    u.cacheWrite += m.cache_creation_input_tokens ?? 0;
    u.cacheRead += m.cache_read_input_tokens ?? 0;
    u.output += m.output_tokens ?? 0;
    if (u.apiCalls === 1) u.firstContext = context;
    u.peakContext = Math.max(u.peakContext, context);
  }
  return { ...u, tools, durationMs, costUSD };
}

const rows = [];
for (const arm of Object.keys(arms)) {
  const armDir = join(base, arm);
  if (!existsSync(armDir)) continue;
  for (const run of readdirSync(armDir).sort()) {
    const dir = join(armDir, run);
    if (!existsSync(join(dir, 'meta.json'))) continue;
    const meta = JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8'));
    const calls = jsonl(join(dir, 'desk.jsonl'));
    const u = usage(jsonl(join(dir, 'transcript.jsonl')));
    const checks = check(meta.ticket, calls);
    const passed = Object.values(checks).filter(Boolean).length;
    const total = Object.keys(checks).length;
    const skillCalls = u.tools.filter(t => t.name === 'Skill').map(t => t.input.skill);
    const loaded = [...new Set(skillCalls.map(s => s.split(':').pop()))];
    const shipsSkill = arm.includes('skill');
    const wanted = !shipsSkill ? null : tickets[meta.ticket].expect.kind === 'status' ? tickets[meta.ticket].skill?.[arm] ?? null : 'refund-desk';
    const askedUser = Boolean(meta.askedUser) || /Enter to select/.test(existsSync(join(dir, 'pane.txt')) ? readFileSync(join(dir, 'pane.txt'), 'utf8') : '');
    const readTemplates = u.tools.some(t => JSON.stringify(t.input).includes('templates.md'));
    const otherTools = [...new Set(u.tools.map(t => t.name))].filter(
      n => !n.startsWith('mcp__desk__') && !['Skill', 'ToolSearch', 'ReadMcpResourceTool'].includes(n),
    );
    rows.push({
      arm,
      ticket: meta.ticket,
      rep: meta.rep,
      error: meta.error,
      passed,
      total,
      perfect: passed === total,
      failed: Object.entries(checks).filter(([, v]) => !v).map(([k]) => k),
      skillLoaded: loaded.length > 0,
      skillsLoaded: loaded,
      rightSkill: wanted ? loaded.includes(wanted) : null,
      extraSkills: loaded.filter(s => s !== wanted),
      askedUser,
      readTemplates,
      otherTools,
      deskCalls: calls.length,
      seconds: u.durationMs == null ? null : u.durationMs / 1000,
      apiCalls: u.apiCalls,
      costUSD: u.costUSD,
      firstContext: u.firstContext,
      peakContext: u.peakContext,
      input: u.input,
      cacheWrite: u.cacheWrite,
      cacheRead: u.cacheRead,
      output: u.output,
    });
  }
}

const avg = (xs, d = 0) => (xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(d) : '-');
const pct = (n, d) => (d ? `${Math.round((100 * n) / d)}%` : '-');
const table = [];
for (const arm of Object.keys(arms)) {
  const r = rows.filter(x => x.arm === arm);
  if (!r.length) continue;
  table.push({
    setup: arms[arm].label,
    runs: r.length,
    'checks passed': `${r.reduce((a, x) => a + x.passed, 0)}/${r.reduce((a, x) => a + x.total, 0)}`,
    'tickets fully right': `${r.filter(x => x.perfect).length}/${r.length}`,
    'right skill loaded': pct(r.filter(x => x.rightSkill).length, r.filter(x => x.rightSkill !== null).length),
    'runs loading an unneeded skill': `${r.filter(x => x.extraSkills.length).length}/${r.length}`,
    'asked the human': r.filter(x => x.askedUser).length,
    'avg seconds': avg(r.filter(x => x.seconds != null).map(x => x.seconds), 1),
    'avg cost $': avg(r.filter(x => x.costUSD != null).map(x => x.costUSD), 4),
    'avg desk calls': avg(r.map(x => x.deskCalls), 1),
    'avg start context': avg(r.map(x => x.firstContext)),
    'avg peak context': avg(r.map(x => x.peakContext)),
    'avg output tokens': avg(r.map(x => x.output)),
    errors: r.filter(x => x.error).length,
  });
}

writeFileSync(join(base, 'results.json'), JSON.stringify({ batch, model, rows, table }, null, 2));
console.table(table);
const misses = rows.filter(x => !x.perfect || x.error || x.otherTools.length);
for (const m of misses) {
  console.log(`${m.arm} ${m.ticket} r${m.rep}: ${m.passed}/${m.total}${m.failed.length ? ' failed ' + m.failed.join(', ') : ''}${m.otherTools.length ? ' · other tools: ' + m.otherTools.join(', ') : ''}${m.error ? ' · ' + m.error : ''}`);
}
