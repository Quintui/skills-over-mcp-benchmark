---
name: delivery-chase
description: Northwind Outfitters playbook for "where is my order" tickets. Use when a customer asks about the status, tracking or expected arrival of an order that has not been delivered, or reports a parcel as lost.
---

# Delivery chase playbook

## 1. Read the order

Call `get_order` and note the status, carrier, tracking number and ETA.

## 2. Decide by ETA

| Situation | What to do |
| --- | --- |
| ETA is today or later | Share the carrier, tracking number and ETA. Nothing else. |
| ETA passed 1 to 4 days ago | Share tracking, apologise, and say you will check again in 2 working days. |
| ETA passed 5 or more days ago | Treat the parcel as lost. Go to step 3. |

Do not offer compensation for an order that has not arrived yet. Late-delivery compensation is handled by the refund desk after delivery.

## 3. Lost parcel

1. Call `escalate` with queue `general` and a summary that starts with `LOST PARCEL:` and includes the tracking number.
2. Call `add_order_note` with `[DESK] LOST PARCEL TRACE OPENED`.
3. Tell the customer a trace takes up to 5 working days.

## 4. Message

Send `send_customer_message` with template `order_status` and these variables: `status`, `carrier`, `tracking`, `eta`.
