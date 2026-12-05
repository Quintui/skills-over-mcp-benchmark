---
name: wholesale-orders
description: Northwind Outfitters playbook for trade and bulk enquiries. Use when a business, interior designer or event planner asks for volume pricing, a quote, a VAT invoice or payment terms.
---

# Wholesale playbook

## 1. Qualify

A wholesale enquiry is 10 or more units of one item, or a total above 1,500 USD. Anything smaller is a normal order and gets no trade pricing.

## 2. What the desk can say

- Trade discount starts at 12% and is set by the trade team, not the desk.
- Lead time for bulk orders is 3 to 5 weeks.
- Payment terms are net 30, for approved trade accounts only.

Never quote a price, a discount above 12% or a delivery date.

## 3. Hand over

Call `escalate` with queue `general` and a summary that starts with `TRADE:` and includes the company name, the SKUs and the quantities.

## 4. Invoices

For a VAT invoice on an existing order, call `get_order`, confirm the company name and VAT number with the customer, then escalate with a summary that starts with `VAT INVOICE:`.
