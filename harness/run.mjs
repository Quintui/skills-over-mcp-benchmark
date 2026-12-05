#!/usr/bin/env node
// Runs tickets through interactive Claude Code sessions in tmux, one fresh session per ticket.
// Skills over MCP do not load in `claude -p` or the Agent SDK, so the session has to be interactive.
//
//   node harness/run.mjs --batch pilot --model claude-sonnet-5-5 --reps 1 --arms skill,tools --tickets T1,T2 --parallel 4

import { execFileSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { arms, tickets } from './tickets.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);
const batch = args.batch ?? 'pilot';
const model = args.model ?? 'claude-sonnet-5-5';
const reps = Number(args.reps ?? 1);
const parallel = Number(args.parallel ?? 4);
const armList = (args.arms ?? 'tools,instructions,skill,local-skill').split(',');
const ticketList = (args.tickets ?? Object.keys(tickets).join(',')).split(',');

const sleep = ms => new Promise(r => setTimeout(r, ms));
const tmux = (...a) => spawnSync('tmux', a, { encoding: 'utf8' });
const pane = (name, history = 0) => tmux('capture-pane', '-t', name, '-p', ...(history ? ['-S', `-${history}`] : [])).stdout ?? '';

function prepareArm(arm) {
  const dir = join(root, 'arms', arm);
  mkdirSync(join(dir, '.claude'), { recursive: true });
  writeFileSync(
    join(dir, '.claude', 'settings.json'),
    JSON.stringify({ permissions: { allow: ['mcp__desk__*'] } }, null, 2) + '\n',
  );
  if (arm === 'local-skill') {
    cpSync(join(root, 'skills', 'refund-desk'), join(dir, '.claude', 'skills', 'refund-desk'), { recursive: true });
  }
  return dir;
}

function findTranscript(sid) {
  const projects = join(homedir(), '.claude', 'projects');
  for (const p of readdirSync(projects)) {
    const f = join(projects, p, `${sid}.jsonl`);
    if (existsSync(f)) return f;
  }
  return null;
}

function turnFinished(transcript) {
  if (!transcript || !existsSync(transcript)) return false;
  return readFileSync(transcript, 'utf8').includes('"subtype":"turn_duration"');
}

async function runOne({ arm, ticket, rep }) {
  const out = join(root, 'runs', batch, model, arm, `${ticket}-r${rep}`);
  if (existsSync(join(out, 'meta.json'))) return { skipped: true };
  mkdirSync(out, { recursive: true });

  const dir = prepareArm(arm);
  const sid = randomUUID();
  const name = `desk-${arm}-${ticket}-r${rep}-${sid.slice(0, 4)}`;
  const mcpConfig = join(out, 'mcp.json');
  writeFileSync(
    mcpConfig,
    JSON.stringify({
      mcpServers: {
        desk: {
          command: 'node',
          args: [join(root, 'server', 'desk.mjs')],
          env: { DESK_ARM: arms[arm].desk, DESK_SKILLS: arms[arm].skills ?? 'skills', DESK_FIRST: arms[arm].first ?? '', DESK_LOG: join(out, 'desk.jsonl') },
        },
      },
    }),
  );

  const cmd = [
    join(root, 'harness', 'clean.sh'),
    'claude',
    '--model', model,
    '--permission-mode', 'auto',
    '--setting-sources', 'project,local',
    '--strict-mcp-config',
    '--mcp-config', mcpConfig,
    '--session-id', sid,
  ].join(' ');
  tmux('new-session', '-d', '-s', name, '-x', '200', '-y', '50', '-c', dir, cmd);

  // Wait for the prompt; accept the one-time trust dialog for a folder this harness just created.
  let ready = false;
  for (let i = 0; i < 60 && !ready; i++) {
    await sleep(1000);
    const screen = pane(name);
    if (/trust this folder/i.test(screen)) {
      tmux('send-keys', '-t', name, 'Down');
      await sleep(300);
      tmux('send-keys', '-t', name, 'Enter');
      continue;
    }
    ready = /auto mode on/.test(screen);
  }
  if (!ready) {
    writeFileSync(join(out, 'pane.txt'), pane(name, 300));
    tmux('kill-session', '-t', name);
    writeFileSync(join(out, 'meta.json'), JSON.stringify({ arm, ticket, rep, model, sid, error: 'never became ready' }));
    return { error: 'never became ready' };
  }
  await sleep(1500);

  const sentAt = Date.now();
  tmux('send-keys', '-t', name, '-l', tickets[ticket].prompt);
  await sleep(500);
  tmux('send-keys', '-t', name, 'Enter');

  let transcript = null;
  let finished = false;
  let askedUser = false;
  for (let i = 0; i < 300 && !finished; i++) {
    await sleep(1000);
    transcript ??= findTranscript(sid);
    finished = turnFinished(transcript);
    // Claude stopped to ask the human a question. Nobody will answer, so the run ends here.
    if (!finished && /Enter to select/.test(pane(name))) {
      askedUser = true;
      break;
    }
  }
  const wallMs = Date.now() - sentAt;

  writeFileSync(join(out, 'pane.txt'), pane(name, 400));
  tmux('send-keys', '-t', name, '/exit');
  await sleep(400);
  tmux('send-keys', '-t', name, 'Enter');
  await sleep(1500);
  tmux('kill-session', '-t', name);

  if (transcript) cpSync(transcript, join(out, 'transcript.jsonl'));
  writeFileSync(
    join(out, 'meta.json'),
    JSON.stringify({ arm, ticket, rep, model, sid, wallMs, finished, askedUser, error: finished || askedUser ? null : 'turn did not finish' }, null, 2),
  );
  return { finished, wallMs };
}

// Interleave setups inside each ticket and repeat, so no setup gets a better time of day.
const queue = [];
for (let rep = 1; rep <= reps; rep++) {
  for (const ticket of ticketList) for (const arm of armList) queue.push({ arm, ticket, rep });
}

console.log(`${queue.length} runs · batch ${batch} · ${model} · ${parallel} at a time`);
let done = 0;
async function worker() {
  for (let job = queue.shift(); job; job = queue.shift()) {
    const result = await runOne(job).catch(e => ({ error: String(e) }));
    done++;
    const status = result.skipped ? 'skipped' : result.error ? `ERROR ${result.error}` : `${(result.wallMs / 1000).toFixed(0)}s`;
    console.log(`[${done}] ${job.arm} ${job.ticket} r${job.rep}: ${status}`);
  }
}
await Promise.all(Array.from({ length: parallel }, worker));
execFileSync('node', [join(root, 'harness', 'score.mjs'), '--batch', batch, '--model', model], { stdio: 'inherit' });
