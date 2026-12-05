---
name: account-privacy
description: Northwind Outfitters playbook for privacy requests. Use when a customer asks to delete their account or data, export what Northwind holds about them, or stop marketing emails.
---

# Account privacy playbook

## 1. Verify first

Before discussing any account detail, the request must come from the email on the account. Call `get_customer` and compare. If it does not match, ask them to write from the account email and stop.

## 2. Requests

| Request | What to do |
| --- | --- |
| Stop marketing | Tell them to use the unsubscribe link in any email. It takes effect within 48 hours. |
| Export my data | Call `escalate` with queue `general` and a summary that starts with `DATA EXPORT:`. Exports are delivered within 30 days. |
| Delete my account | Call `escalate` with queue `general` and a summary that starts with `DATA DELETION:`. |

## 3. Limits to explain

Order and invoice records are kept for 7 years for tax law, even after deletion. Open orders must be delivered or cancelled before an account can be deleted.

## 4. Notes

Never put the reason for a privacy request into an order note. Write only `[DESK] PRIVACY REQUEST LOGGED`.
