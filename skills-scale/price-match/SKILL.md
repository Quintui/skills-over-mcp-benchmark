---
name: price-match
description: Northwind Outfitters playbook for price adjustment requests. Use when a customer says an item is now cheaper on the Northwind site or at another shop and asks for the difference back.
---

# Price match playbook

## 1. Our own price drops

Northwind refunds the difference when its own price drops within 14 days of the order date.

1. Call `get_order` and check the order is 14 days old or less.
2. The difference must be at least 5 USD. Smaller differences are declined.
3. Hand over to finance: call `escalate` with queue `finance` and a summary that starts with `PRICE ADJUST:` and states both prices. The desk never issues price adjustments itself.

## 2. Competitor prices

Northwind does not match other shops. Say so plainly and do not apologise for the policy.

## 3. Sale and clearance

Items bought in a sale or from clearance are excluded from adjustments, whatever happens to the price afterwards.

## 4. Note

Call `add_order_note` with `[DESK] PRICE ADJUST REQUESTED` or `[DESK] PRICE ADJUST DECLINED`.
