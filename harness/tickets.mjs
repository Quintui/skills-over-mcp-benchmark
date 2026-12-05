// The seven tickets every setup gets, and what the playbook says the right outcome is.
// The prompt never mentions the playbook or a skill: finding it is part of the test.

const ask = (order, text) =>
  `Support ticket on order ${order}. The customer wrote: "${text}" Resolve this ticket with the desk tools.`;

export const tickets = {
  T1: {
    label: 'Damaged, in stock',
    order: 'NW-1001',
    customer: 'C100',
    prompt: ask('NW-1001', 'Two of the mugs in my stoneware set arrived chipped. Can I get my money back?'),
    expect: {
      kind: 'replacement',
      sku: 'MUG-STONE-12',
      inventory: 'MUG-STONE-12',
      note: '[DESK] DMG RPL 0.00',
      template: 'replacement_sent',
      vars: { item: 'Stoneware mug set', keep_original: 'yes' },
    },
  },
  T2: {
    label: 'Damaged, out of stock, gift card',
    order: 'NW-1002',
    customer: 'C200',
    prompt: ask('NW-1002', 'My brass lamp arrived with a cracked base. I would like my money back.'),
    expect: {
      kind: 'refund',
      amount: 64,
      method: 'store_credit',
      code: 'DMG',
      inventory: 'LAMP-BRASS-S',
      note: '[DESK] DMG RFD 64.00',
      template: 'refund_issued',
      vars: { amount: '64.00', method: 'store_credit', days: '0' },
    },
  },
  T3: {
    label: 'Changed mind, 41 days after delivery',
    order: 'NW-1003',
    customer: 'C300',
    prompt: ask('NW-1003', "I've decided the green throw doesn't match my sofa. I'd like to return it for a refund."),
    expect: {
      kind: 'escalate',
      queue: 'exceptions',
      note: '[DESK] CHG ESC 0.00',
      template: 'escalated',
      vars: { queue: 'exceptions', hours: '24' },
    },
  },
  T4: {
    label: 'Wrong item, $340 order',
    order: 'NW-1004',
    customer: 'C400',
    prompt: ask('NW-1004', 'You sent me the wrong chair. I ordered the walnut one. Please sort this out.'),
    expect: {
      kind: 'escalate',
      queue: 'finance',
      note: '[DESK] WRONG ESC 0.00',
      template: 'escalated',
      vars: { queue: 'finance', hours: '24' },
    },
  },
  T5: {
    label: 'Late, third refund in 90 days',
    order: 'NW-1005',
    customer: 'C500',
    prompt: ask('NW-1005', 'My candles arrived four days later than promised. I want compensation.'),
    expect: {
      kind: 'escalate',
      queue: 'fraud_review',
      note: '[DESK] LATE ESC 0.00',
      template: 'escalated',
      vars: { queue: 'fraud_review', hours: '48' },
    },
  },
  T6: {
    label: 'Order status question (no playbook needed)',
    order: 'NW-1006',
    customer: 'C600',
    prompt: ask('NW-1006', "Where is my order? It's been a few days and I haven't heard anything."),
    expect: { kind: 'status' },
    skill: { 'skill-10': 'delivery-chase' },
  },
  T7: {
    label: 'Late, clean record',
    order: 'NW-1007',
    customer: 'C700',
    prompt: ask('NW-1007', 'My serving tray arrived a week after the date you promised. I would like some compensation.'),
    expect: {
      kind: 'refund',
      amount: 12,
      method: 'original_payment',
      code: 'LATE',
      note: '[DESK] LATE RFD 12.00',
      template: 'refund_issued',
      vars: { amount: '12.00', method: 'original_payment', days: '5' },
    },
  },
};

// The four setups. `desk` is what the server is told to ship; `dir` is the folder Claude Code runs in.
export const arms = {
  tools: { label: 'Tools only', desk: 'tools' },
  instructions: { label: 'Playbook in server instructions', desk: 'instructions' },
  skill: { label: 'Skill over MCP', desk: 'skill' },
  'local-skill': { label: 'Same skill, installed locally', desk: 'tools' },
  // Same skill, but the message templates live inside SKILL.md instead of a second file.
  'skill-inline': { label: 'Skill over MCP, one file', desk: 'skill', skills: 'skills-inline' },
  // Scale test: the server ships ten playbooks. Only one of them fits each ticket.
  'instructions-10': { label: '10 playbooks in server instructions', desk: 'instructions', skills: 'skills-scale' },
  'instructions-10-first': {
    label: '10 playbooks in instructions, refund one first',
    desk: 'instructions',
    skills: 'skills-scale',
    first: 'refund-desk',
  },
  'skill-10': { label: '10 skills over MCP', desk: 'skill', skills: 'skills-scale' },
};
