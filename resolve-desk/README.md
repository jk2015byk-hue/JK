# ResolveDesk — local-first, outcome-based customer support

Paste a customer message and ResolveDesk will **mask personal data**, **classify the intent**, **decide whether it can be resolved without a human**, and **draft a reply in Korean, English, or Japanese** — with a per-resolution billing dashboard.

Everything runs in your browser. There is no server, no account, and no outbound network request.

- App: `index.html` (open it over HTTPS; install it from your browser's "Add to Home screen")
- Version: v1.0
- Languages: 한국어 / English / 日本語

## What it does

1. **Paste a message** — up to 4,000 characters, `Ctrl/⌘+Enter` to analyse.
2. **Masks personal data** before anything else happens — e-mail, phone (KR/international), card, bank account, resident registration number, order number (last 4 kept).
3. **Classifies the intent** — shipping, refund, exchange, billing/subscription, account/security, escalation.
4. **Judges autonomy** — `can resolve without a human` / `needs a human` / `blocked`, with a plain-language reason.
5. **Drafts a reply** in ko/en/ja — editable, copyable. Blocked cases never produce a refund approval or internal-policy disclosure.
6. **Shows the economics** — unresolvable-free count × $0.99 vs a flat $29/month, break-even at 30 cases, intent mix.
7. **Exports** — escalation summary, feedback (👍/👎 + note), CSV (Excel BOM, formula-injection safe), plain text.
8. **PWA** — works offline after the first load.

## What it does not do

- It never messages a customer, never issues a refund, and never connects to an order, shipping, or payment system.
- It never sends your text anywhere: the page runs under `connect-src 'none'`.
- It does not give legal, medical, or tax advice.

The draft is a draft: a human still sends it, and the final responsibility for a customer reply stays with the seller.

## Privacy and security

| Item | Implementation |
|---|---|
| Outbound traffic | None. `connect-src 'none'`; no `fetch`/XHR/Beacon/WebSocket code |
| Scripts/styles | Strict CSP, inline script and style allowed only by SHA-256 hash, no `unsafe-inline`, no `eval` |
| XSS | All user input is rendered via `textContent`/`value` |
| Personal data | Masked before classification, drafting, or storage; the raw message is not stored |
| Storage | One `localStorage` key (`rd.v1`), max 300 records, "Clear history" deletes it |
| Payments | The app processes no payment |

## Getting started

Open the deployed page, or serve the folder locally:

```bash
python3 -m http.server 8080
# then http://localhost:8080/index.html
```

## Contact

Questions, or a policy setup for your store: **jk2015byk@gmail.com**

---

© 2026. Provided as-is; the autonomy thresholds (auto-refund limits, sensitive product list) are examples and must be adapted to each store's own policy before use.
