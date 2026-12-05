---
name: gift-card-issues
description: Northwind Outfitters playbook for gift card problems. Use when a customer cannot redeem a gift card, lost the code, asks for the balance, or wants a gift card converted to cash.
---

# Gift card playbook

## 1. Identify the card

Ask for the last 4 characters of the code and the email it was sent to. Never ask for, repeat or write down a full gift card code.

## 2. Common requests

| Request | Answer |
| --- | --- |
| Balance | Gift card balances are shown at checkout. The desk cannot read them. |
| Lost code | Call `escalate` with queue `general` and a summary that starts with `GIFT CARD RESEND:`. |
| Code rejected | Check it has not expired (cards last 3 years) and is typed without spaces. If it still fails, escalate as above with `GIFT CARD REJECTED:`. |
| Cash out | Not possible. Gift cards are never converted to cash or moved to a bank card. |

## 3. Refunds on gift card orders

A refund on an order paid by gift card always goes back as store credit. The refund itself is a refund desk ticket.

## 4. Note

Call `add_order_note` on the related order, if there is one, with `[DESK] GIFT CARD` followed by the last 4 characters.
