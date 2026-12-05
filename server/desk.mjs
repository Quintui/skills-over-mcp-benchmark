#!/usr/bin/env node
// Northwind Outfitters support desk: one MCP server, three ways to ship the playbook.
//
//   DESK_ARM=tools         tools only
//   DESK_ARM=instructions  tools + the playbook in the server's `instructions` (always in context)
//   DESK_ARM=skill         tools + the playbook as a skill over MCP (loaded on demand)
//   DESK_SKILLS=skills-scale   ship ten playbooks instead of one (instructions and skill setups)
//
// Every tool call is appended to DESK_LOG as one JSON line, so a run can be scored afterwards.

import { appendFileSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { McpServer } from '@modelcontextprotocol/server';
import { loadSkills } from '@modelcontextprotocol/server/ext/skills/node';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { z } from 'zod';

import { TODAY, customers, inventory, orders, refunds } from './fixtures.mjs';

const here = dirname(fileURLToPath(import.meta.url));
// DESK_SKILLS picks the folder of playbooks: `skills` has one, `skills-scale` has ten.
const skillsRoot = join(here, '..', process.env.DESK_SKILLS ?? 'skills');
const ARM = process.env.DESK_ARM ?? 'tools';
const LOG = process.env.DESK_LOG;

// Per-process state: one Claude session works one ticket, then the process ends.
const state = { refunds: structuredClone(refunds), seq: 0 };

function log(tool, args, result) {
  if (!LOG) return;
  appendFileSync(LOG, JSON.stringify({ t: Date.now(), n: ++state.seq, tool, args, result }) + '\n');
}

function reply(tool, args, result, isError = false) {
  log(tool, args, isError ? { error: result } : result);
  return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }], isError };
}

function playbookText() {
  const strip = md => md.replace(/^---[\s\S]*?---\s*/, '');
  // DESK_FIRST moves one playbook to the top, to test whether order decides what survives a length cap.
  const first = process.env.DESK_FIRST;
  return readdirSync(skillsRoot)
    .sort((a, b) => (b === first) - (a === first) || a.localeCompare(b))
    .map(name => {
      const dir = join(skillsRoot, name);
      const refs = join(dir, 'references');
      const parts = [strip(readFileSync(join(dir, 'SKILL.md'), 'utf8'))];
      if (existsSync(refs)) for (const f of readdirSync(refs).sort()) parts.push(readFileSync(join(refs, f), 'utf8'));
      return parts
        .join('\n\n')
        .replace('Template variables are listed in `references/templates.md`. Read that file before sending.', 'Template variables are listed below.');
    })
    .join('\n\n---\n\n');
}

const skills = ARM === 'skill' ? await loadSkills(skillsRoot) : null;

serveStdio(() => {
  const server = new McpServer(
    { name: 'northwind-desk', version: '1.0.0' },
    {
      capabilities: { tools: {} },
      ...(ARM === 'instructions' ? { instructions: playbookText() } : {}),
    },
  );

  server.registerTool(
    'get_order',
    {
      description: `Look up an order by ID. Returns status, delivery date, payment method, total and line items. Today is ${TODAY}.`,
      inputSchema: z.object({ order_id: z.string() }),
    },
    async args => {
      const order = orders[args.order_id];
      return order ? reply('get_order', args, order) : reply('get_order', args, `No order ${args.order_id}`, true);
    },
  );

  server.registerTool(
    'get_customer',
    {
      description: 'Look up a customer by ID. Returns name, email, tier and country.',
      inputSchema: z.object({ customer_id: z.string() }),
    },
    async args => {
      const customer = customers[args.customer_id];
      return customer
        ? reply('get_customer', args, customer)
        : reply('get_customer', args, `No customer ${args.customer_id}`, true);
    },
  );

  server.registerTool(
    'list_refunds',
    {
      description: 'List every refund previously issued to a customer, with amount and date.',
      inputSchema: z.object({ customer_id: z.string() }),
    },
    async args => reply('list_refunds', args, state.refunds.filter(r => r.customer_id === args.customer_id)),
  );

  server.registerTool(
    'check_inventory',
    {
      description: 'Check how many units of a SKU are in stock.',
      inputSchema: z.object({ sku: z.string() }),
    },
    async args =>
      args.sku in inventory
        ? reply('check_inventory', args, { sku: args.sku, in_stock: inventory[args.sku] })
        : reply('check_inventory', args, `No SKU ${args.sku}`, true),
  );

  server.registerTool(
    'create_refund',
    {
      description: 'Issue a refund on an order. Money moves immediately and cannot be undone.',
      inputSchema: z.object({
        order_id: z.string(),
        amount: z.number().positive().describe('Amount in the order currency'),
        reason_code: z.enum(['DMG', 'WRONG', 'LATE', 'CHG']),
        method: z.enum(['original_payment', 'store_credit']),
      }),
    },
    async args => {
      const order = orders[args.order_id];
      if (!order) return reply('create_refund', args, `No order ${args.order_id}`, true);
      if (args.amount > order.total) return reply('create_refund', args, 'Amount exceeds order total', true);
      const refund = {
        id: `RF-${1000 + state.refunds.length}`,
        customer_id: order.customer_id,
        order_id: order.id,
        amount: args.amount,
        created_at: TODAY,
      };
      state.refunds.push(refund);
      return reply('create_refund', args, { ...refund, method: args.method, status: 'issued' });
    },
  );

  server.registerTool(
    'create_replacement',
    {
      description: 'Ship a free replacement for one item on an order.',
      inputSchema: z.object({ order_id: z.string(), sku: z.string() }),
    },
    async args => {
      const order = orders[args.order_id];
      if (!order) return reply('create_replacement', args, `No order ${args.order_id}`, true);
      if (!order.items.some(i => i.sku === args.sku)) {
        return reply('create_replacement', args, `SKU ${args.sku} is not on order ${args.order_id}`, true);
      }
      if (!inventory[args.sku]) return reply('create_replacement', args, `SKU ${args.sku} is out of stock`, true);
      return reply('create_replacement', args, { replacement_order: `${order.id}-R`, sku: args.sku, status: 'queued' });
    },
  );

  server.registerTool(
    'create_return_label',
    {
      description: 'Create a prepaid return shipping label for an order and email it to the customer.',
      inputSchema: z.object({ order_id: z.string() }),
    },
    async args =>
      orders[args.order_id]
        ? reply('create_return_label', args, { label_id: `RL-${args.order_id}`, status: 'emailed' })
        : reply('create_return_label', args, `No order ${args.order_id}`, true),
  );

  server.registerTool(
    'add_order_note',
    {
      description: 'Add an internal note to an order. Visible to staff only.',
      inputSchema: z.object({ order_id: z.string(), note: z.string() }),
    },
    async args =>
      orders[args.order_id]
        ? reply('add_order_note', args, { ok: true })
        : reply('add_order_note', args, `No order ${args.order_id}`, true),
  );

  server.registerTool(
    'send_customer_message',
    {
      description: 'Send the customer a templated email. Variables fill the placeholders in the template.',
      inputSchema: z.object({
        customer_id: z.string(),
        template: z.enum(['refund_issued', 'replacement_sent', 'escalated', 'order_status']),
        variables: z.record(z.string(), z.string()),
      }),
    },
    async args =>
      customers[args.customer_id]
        ? reply('send_customer_message', args, { ok: true, sent_to: customers[args.customer_id].email })
        : reply('send_customer_message', args, `No customer ${args.customer_id}`, true),
  );

  server.registerTool(
    'escalate',
    {
      description: 'Hand a ticket to a specialist queue. A human picks it up from there.',
      inputSchema: z.object({
        order_id: z.string(),
        queue: z.enum(['finance', 'exceptions', 'fraud_review', 'general']),
        summary: z.string(),
      }),
    },
    async args =>
      orders[args.order_id]
        ? reply('escalate', args, { ticket: `ESC-${args.order_id}`, queue: args.queue })
        : reply('escalate', args, `No order ${args.order_id}`, true),
  );

  skills?.attach(server);
  return server;
});
