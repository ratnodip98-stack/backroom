# Backroom

Five free tools for the marketing problems nobody owns. Open `index.html` and it works. No server, no account, no data leaves the page.

| Tool | The question it answers |
|---|---|
| **Scheme Verdict** | Will this discount, free-goods deal or rebate pay for itself? How much extra volume does it need? |
| **Gut Check Ledger** | Is our team's confidence any good? Logs predictions, scores them (hit rate, Brier score, calibration). |
| **Claim Locker** | What proof sits behind each marketing claim, who owns it, and when does it expire? |
| **Definition Court** | Do marketing, sales and finance mean the same thing by "lead", "customer" and "CAC"? Builds one agreed dictionary. |
| **Promo Hangover** | Did the promo create sales, or just pull next month's forward? |

Every verdict comes from rules you can read (see "How it is decided" inside each tool). There is no AI and no black box.

## Limits

- Scheme Verdict uses your expected lift. Use the lift past schemes really delivered.
- Promo Hangover uses a flat baseline. It warns about drift but does not model seasonality. For proof, run a test with a control group.
- Claim Locker is a record-keeper and checklist, not legal advice.
- Definition Court compares wording overlap. It flags, you judge.
- Data is saved in your browser only. Use the copy buttons to export.

## Run it

- **Locally:** open `index.html`.
- **GitHub Pages:** push the files, then Settings > Pages > Deploy from branch `main` (root).

## Develop

```
engine.js    rules for all five tools (pure functions)
head.html    page shell, styles, copy
app.js       interface
build.js     inlines engine.js and app.js into head.html -> index.html
test.js      node test.js
```

```
node test.js && node build.js
```

## Contributing

Ideas welcome: new scheme types (tiered volume, bundle), seasonality in Promo Hangover, better definition matching, translations. Open an issue with a real example and the verdict you expected.

## Licence

MIT. See `LICENSE`.
