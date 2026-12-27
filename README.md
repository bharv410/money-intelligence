# Money Intelligence by Billie Cash AI

Website Flipper helps a developer decide whether a website needs a specific change, build a private preview, and summarize verified buyer outcomes. The package runs locally with no dependencies, API keys, telemetry, or network requests.

## Install

Use Node.js 22 or newer. Install the versioned release from GitHub with npm.

```sh
npm install https://github.com/bharv410/money-intelligence/releases/download/v0.1.0/billiecashai-money-intelligence-0.1.0.tgz
```

## Try a fictional booking repair

Save this as `demo.mjs` and run `node demo.mjs > preview.html`. Open the file locally. The example uses a reserved domain.

```js
import { findOpportunity, buildPreview, summarizeOutcome } from "@billiecashai/money-intelligence"

const observation = {
  checkedAt: new Date().toISOString(),
  verdict: "bad_site",
  website: "https://harbor.example",
  issues: ["broken_booking_link"]
}

const decision = findOpportunity(observation)
if (!decision.eligible) throw new Error(decision.reason)

const preview = buildPreview(observation, {
  businessName: "Harbor Bikes",
  actionUrl: "https://harbor.example/book"
})
console.log(preview)

// Fictional events for a single offer. Record only verified events in a real integration.
const events = [
  { type: "received" },
  { type: "accepted" },
  { type: "paid", orderId: "demo-01", netCents: 12000 }
]
console.error(summarizeOutcome(events))
```

The example prints a booking page to standard output and a fictional payment summary to standard error. The package can also be imported as an ES module in a browser.

## Evidence and previews

Use the time of the actual inspection for `checkedAt`. Supply a UTC ISO timestamp ending in Z. Checks expire at seven days. The caller verifies the website, issue, and destination. The package never visits the site.

- Use `confirmed_absent` or `no_site` only after confirming the business has no website. Omit the URL and issues. The preview offers a contact action.
- Use `bad_site` with a website URL and a verified issue. A broken booking link takes priority over a broken contact link or missing contact action.
- Use `unknown` for an incomplete check. Unknown issues, contradictory signals, and stale observations are ineligible.
- Exclude directory listings before calling the package. The built-in filter covers Facebook, Instagram, Linktree, Yelp, TikTok, X, Google, Tripadvisor, Google Business sites, and Nextdoor. Check other listings yourself.

`buildPreview` rechecks eligibility and returns an HTML string. Use a confirmed public HTTPS destination without a query string or fragment. The preview includes the supplied business name and destination. Keep the file private until reviewed. Following the link opens the supplied destination.

## Buyer outcomes

Pass one ordered event list for one buyer and one offer. Start with an empty list for a draft. Add `received` after confirmed delivery, `accepted` after buyer agreement, then a `paid` event for each settled order. Use positive integer net cents in a single currency and a stable, opaque order reference. Recalculate from corrected records after refunds.

A repeated payment with the same reference and amount counts once. A second distinct order produces `repeat_paid`. Conflicting payments and out-of-order events throw. Only the stage, order count, and net cents appear in the result. The caller owns the event history and verifies the payments.

## Development

Run `npm test` for the tests and `npm run gate` for a clean offline install of the packed release. Use fictional data in examples, tests, and issues. Keep customer names, contact details, private URLs, and payment records out of the repository.

[MIT license](LICENSE)
