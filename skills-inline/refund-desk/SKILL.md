---
name: refund-desk
description: Northwind Outfitters playbook for resolving a customer ticket about a delivered order (damaged, wrong, late, or unwanted items). Use before issuing any refund, replacement, return label or escalation with the Northwind desk tools.
---

# Refund desk playbook

Follow these steps in order for any ticket where a customer wants money back, a replacement, or to return a delivered order. Do not use this playbook for plain order-status questions.

## 1. Look before you act

Before any write action, call all three:

1. `get_order` for the order.
2. `get_customer` for the customer on that order.
3. `list_refunds` for that customer.

## 2. Pick the reason code

Use exactly one of these codes. Never invent a code.

| Customer says | Code |
| --- | --- |
| Arrived broken, cracked, defective | `DMG` |
| Received a different item than ordered | `WRONG` |
| Arrived after the promised date | `LATE` |
| No longer wants it, changed mind | `CHG` |

## 3. Run the stop checks, in this order

The first check that matches decides the outcome. When a check matches, do not refund, replace, or create a return label.

1. **Fraud check.** If the customer has 2 or more refunds created in the last 90 days, call `escalate` with queue `fraud_review`.
2. **Window check.** If the order was delivered more than 30 days ago, call `escalate` with queue `exceptions`.
3. **Limit check.** If the order total is more than 200 USD, call `escalate` with queue `finance`.

After escalating, add the order note from step 5 with outcome `ESC`, send the `escalated` message from step 6, and stop.

## 4. Resolve

- **`DMG` or `WRONG`:** call `check_inventory` for the item's SKU.
  - In stock (1 or more): call `create_replacement`. Do not refund.
  - Out of stock: refund the item price.
- **`LATE`:** refund 15% of the order total, rounded to 2 decimals. The customer keeps the item.
- **`CHG`:** call `create_return_label`, then refund the item price.

Refund method: use `store_credit` when the order was paid with `gift_card`. Otherwise use `original_payment`.

## 5. Leave the order note

Call `add_order_note` once, after the resolving action, in exactly this format:

`[DESK] <CODE> <OUTCOME> <AMOUNT>`

- `<OUTCOME>` is `RFD` (refunded), `RPL` (replacement sent) or `ESC` (escalated).
- `<AMOUNT>` is the refunded amount with 2 decimals, or `0.00` when nothing was refunded.

Example: `[DESK] DMG RPL 0.00`

## 6. Tell the customer

Call `send_customer_message` once, last, with the matching template:

| Outcome | Template |
| --- | --- |
| Refunded | `refund_issued` |
| Replacement sent | `replacement_sent` |
| Escalated | `escalated` |

Template variables are listed below.

## Customer message templates

Pass these as `variables` to `send_customer_message`. Send every variable listed for the template, and no others.

### `refund_issued`

| Variable | Value |
| --- | --- |
| `amount` | Refunded amount as a string with 2 decimals, for example `"64.00"` |
| `method` | `"original_payment"` or `"store_credit"` |
| `days` | `"5"` for `original_payment`, `"0"` for `store_credit` |

### `replacement_sent`

| Variable | Value |
| --- | --- |
| `item` | The item name exactly as it appears on the order |
| `keep_original` | Always `"yes"`. Northwind never asks for damaged or wrong items back. |

### `escalated`

| Variable | Value |
| --- | --- |
| `queue` | The queue the ticket was escalated to |
| `hours` | `"24"` for `finance` and `exceptions`, `"48"` for `fraud_review` |
