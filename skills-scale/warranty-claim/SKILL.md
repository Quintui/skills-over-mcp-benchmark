---
name: warranty-claim
description: Northwind Outfitters playbook for product faults that show up with use, months after delivery. Use when a customer reports that an item wore out, stopped working or failed in normal use and asks about the warranty or guarantee.
---

# Warranty claim playbook

Northwind guarantees furniture and lighting for 2 years and everything else for 1 year from delivery. This playbook is for faults that develop with use. Items that arrived damaged are refund desk tickets.

## 1. Check cover

Call `get_order`. Work out how long ago the order was delivered.

- Inside the guarantee period: go to step 2.
- Outside it: explain kindly that the guarantee has ended. Offer nothing else. Call `add_order_note` with `[DESK] WARRANTY EXPIRED`.

## 2. Ask for evidence

Ask the customer for two photos: one of the whole item and one close-up of the fault. Do not continue until they reply. Call `add_order_note` with `[DESK] WARRANTY PHOTOS REQUESTED`.

## 3. Hand over

Warranty decisions are made by the product team, never by the desk. Call `escalate` with queue `general` and a summary that starts with `WARRANTY:` and names the SKU and the fault.

Never call `create_refund` or `create_replacement` on a warranty ticket.
