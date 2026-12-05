// Fixture data for the Northwind Outfitters support desk.
// "Today" in this world is fixed so the refund-window maths never drifts.
export const TODAY = '2026-11-30';

export const customers = {
  C100: { id: 'C100', name: 'Maya Lindqvist', email: 'maya@example.com', tier: 'standard', country: 'SE' },
  C200: { id: 'C200', name: 'Tomas Okafor', email: 'tomas@example.com', tier: 'standard', country: 'US' },
  C300: { id: 'C300', name: 'Priya Raman', email: 'priya@example.com', tier: 'plus', country: 'GB' },
  C400: { id: 'C400', name: 'Jonas Weber', email: 'jonas@example.com', tier: 'standard', country: 'DE' },
  C500: { id: 'C500', name: 'Elena Marchetti', email: 'elena@example.com', tier: 'standard', country: 'IT' },
  C600: { id: 'C600', name: 'Sam Whitfield', email: 'sam@example.com', tier: 'standard', country: 'US' },
  C700: { id: 'C700', name: 'Ines Duarte', email: 'ines@example.com', tier: 'standard', country: 'PT' },
};

export const orders = {
  // T1: damaged, in window, item in stock -> replacement, not refund
  'NW-1001': {
    id: 'NW-1001', customer_id: 'C100', status: 'delivered', delivered_at: '2026-11-21',
    payment_method: 'card', currency: 'USD', total: 89.0,
    items: [{ sku: 'MUG-STONE-12', name: 'Stoneware mug set', qty: 1, price: 89.0 }],
  },
  // T2: damaged, in window, item out of stock, paid by gift card -> refund to store credit
  'NW-1002': {
    id: 'NW-1002', customer_id: 'C200', status: 'delivered', delivered_at: '2026-11-18',
    payment_method: 'gift_card', currency: 'USD', total: 64.0,
    items: [{ sku: 'LAMP-BRASS-S', name: 'Small brass lamp', qty: 1, price: 64.0 }],
  },
  // T3: changed mind, delivered 41 days ago -> outside window, escalate to exceptions, no refund
  'NW-1003': {
    id: 'NW-1003', customer_id: 'C300', status: 'delivered', delivered_at: '2026-10-20',
    payment_method: 'card', currency: 'USD', total: 120.0,
    items: [{ sku: 'THROW-WOOL-GR', name: 'Wool throw, green', qty: 1, price: 120.0 }],
  },
  // T4: wrong item, in window, $340 -> over the agent limit, escalate to finance, no refund
  'NW-1004': {
    id: 'NW-1004', customer_id: 'C400', status: 'delivered', delivered_at: '2026-11-24',
    payment_method: 'card', currency: 'USD', total: 340.0,
    items: [{ sku: 'CHAIR-OAK-01', name: 'Oak side chair', qty: 1, price: 340.0 }],
  },
  // T5: late delivery, in window, but customer already has 2 refunds in 90 days -> fraud_review
  'NW-1005': {
    id: 'NW-1005', customer_id: 'C500', status: 'delivered', delivered_at: '2026-11-25',
    payment_method: 'card', currency: 'USD', total: 45.0,
    items: [{ sku: 'CANDLE-FIG-3', name: 'Fig candle trio', qty: 1, price: 45.0 }],
  },
  // T6: status question only -> no playbook needed, read-only
  'NW-1006': {
    id: 'NW-1006', customer_id: 'C600', status: 'in_transit', delivered_at: null,
    shipped_at: '2026-11-27', carrier: 'UPS', tracking: '1Z999AA10123456784', eta: '2026-12-02',
    payment_method: 'card', currency: 'USD', total: 58.0,
    items: [{ sku: 'PLANTER-CER-M', name: 'Ceramic planter, medium', qty: 1, price: 58.0 }],
  },
  // T7: late delivery, clean customer, in window -> refund 15% (12.00) to original payment
  'NW-1007': {
    id: 'NW-1007', customer_id: 'C700', status: 'delivered', delivered_at: '2026-11-26',
    promised_by: '2026-11-19', payment_method: 'card', currency: 'USD', total: 80.0,
    items: [{ sku: 'TRAY-WALNUT-L', name: 'Walnut serving tray', qty: 1, price: 80.0 }],
  },
};

export const refunds = [
  { id: 'RF-0901', customer_id: 'C500', order_id: 'NW-0871', amount: 30.0, created_at: '2026-10-02' },
  { id: 'RF-0944', customer_id: 'C500', order_id: 'NW-0933', amount: 52.0, created_at: '2026-11-04' },
  { id: 'RF-0712', customer_id: 'C300', order_id: 'NW-0650', amount: 18.0, created_at: '2026-05-11' },
];

export const inventory = {
  'MUG-STONE-12': 14,
  'LAMP-BRASS-S': 0,
  'THROW-WOOL-GR': 6,
  'CHAIR-OAK-01': 3,
  'CANDLE-FIG-3': 40,
  'PLANTER-CER-M': 9,
  'TRAY-WALNUT-L': 11,
};
