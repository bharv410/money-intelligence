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
