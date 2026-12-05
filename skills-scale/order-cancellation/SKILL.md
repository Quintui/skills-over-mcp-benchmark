---
name: order-cancellation
description: Northwind Outfitters playbook for cancelling an order that has not been delivered yet. Use when a customer asks to cancel, stop or undo an order that is still processing or in transit.
---

# Order cancellation playbook

Use this for orders that have not been delivered. For delivered orders, use the refund desk playbook instead.

## 1. Check the order

Call `get_order`. The status decides what you can do.

| Status | What to do |
| --- | --- |
| `processing` | Cancel in full. Go to step 2. |
| `in_transit` | You cannot cancel. Go to step 3. |
| `delivered` | Stop. This is a refund desk ticket. |

## 2. Cancel a processing order

1. Call `escalate` with queue `general` and a summary that starts with `CANCEL:`. The warehouse team stops the pick.
2. Call `add_order_note` with `[DESK] CANCEL REQUESTED`.
3. Tell the customer the cancellation takes up to 2 hours and that the charge drops off their statement in 3 to 5 working days.

Never call `create_refund` for a processing order. The payment is voided, not refunded.

## 3. Order already in transit

1. Tell the customer the parcel cannot be stopped and that they can refuse it at the door.
2. Call `add_order_note` with `[DESK] CANCEL TOO LATE`.
3. Do not create a return label yet. The label is created only after the parcel is delivered or refused.
