# Customer message templates

Pass these as `variables` to `send_customer_message`. Send every variable listed for the template, and no others.

## `refund_issued`

| Variable | Value |
| --- | --- |
| `amount` | Refunded amount as a string with 2 decimals, for example `"64.00"` |
| `method` | `"original_payment"` or `"store_credit"` |
| `days` | `"5"` for `original_payment`, `"0"` for `store_credit` |

## `replacement_sent`

| Variable | Value |
| --- | --- |
| `item` | The item name exactly as it appears on the order |
| `keep_original` | Always `"yes"`. Northwind never asks for damaged or wrong items back. |

## `escalated`

| Variable | Value |
| --- | --- |
| `queue` | The queue the ticket was escalated to |
| `hours` | `"24"` for `finance` and `exceptions`, `"48"` for `fraud_review` |
