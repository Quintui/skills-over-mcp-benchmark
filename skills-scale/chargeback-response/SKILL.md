---
name: chargeback-response
description: Northwind Outfitters playbook for payment disputes. Use when a customer says they disputed a charge with their bank, or when a ticket mentions a chargeback, a dispute notice or an unrecognised charge.
---

# Chargeback playbook

## 1. Do not move money

While a dispute is open, never call `create_refund`, `create_replacement` or `create_return_label` on that order. Paying twice cannot be undone.

## 2. Gather the facts

Call `get_order` and `get_customer`. Note the delivery date, the tracking number if there is one, and whether the customer contacted the desk before disputing.

## 3. Hand over

Call `escalate` with queue `finance` and a summary that starts with `CHARGEBACK:` and lists the facts from step 2. Finance has 7 days to answer the bank.

## 4. Talk to the customer

Tell them the dispute is with their bank now and that Northwind will respond through the bank. Do not argue the case and do not ask them to withdraw the dispute.

## 5. Note

Call `add_order_note` with `[DESK] CHARGEBACK OPEN`.
