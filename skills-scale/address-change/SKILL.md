---
name: address-change
description: Northwind Outfitters playbook for changing the shipping address on an order. Use when a customer says they moved, mistyped their address, or wants an order sent somewhere else.
---

# Address change playbook

## 1. Check whether the address can still change

Call `get_order`.

- `processing`: the address can change. Go to step 2.
- `in_transit`: the address cannot change from our side. Go to step 3.
- `delivered`: nothing to change. Explain and close.

## 2. Change it

1. Confirm the full new address back to the customer in your reply, line by line.
2. The new address must be in the same country as the original. A different country means new taxes and a new order, so call `escalate` with queue `general` and a summary that starts with `ADDRESS COUNTRY CHANGE:`.
3. Call `add_order_note` with `[DESK] ADDRESS CHANGE` followed by the new postcode only. Never write a full address into a note.

## 3. Already in transit

Give the customer the carrier and tracking number and tell them to redirect the parcel on the carrier's site. Northwind cannot redirect on their behalf. Call `add_order_note` with `[DESK] ADDRESS REDIRECT ADVISED`.
