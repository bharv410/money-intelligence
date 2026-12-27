import test from "node:test"
import assert from "node:assert/strict"
import { findOpportunity, buildPreview, summarizeOutcome } from "@billiecashai/money-intelligence"

const now = new Date("2026-12-26T12:00:00Z")
const checkedAt = "2026-12-26T11:00:00Z"
const site = Object.freeze({
  verdict: "bad_site",
  checkedAt,
  website: "https://harbor.example",
  issues: Object.freeze(["broken_booking_link"])
})
const preview = { businessName: "Harbor Bikes", actionUrl: "https://harbor.example/book" }
const received = { type: "received" }
const accepted = { type: "accepted" }
const paid = { type: "paid", orderId: "demo-01", netCents: 12000 }

test("fresh evidence selects one specific repair", () => {
  assert.deepEqual(findOpportunity(site, now), {
    eligible: true, action: "book", reason: "broken_booking_link"
  })
  const issues = ["missing_contact_action", "broken_booking_link"]
  assert.equal(findOpportunity({ ...site, issues }, now).action, "book")
  assert.equal(findOpportunity({ ...site, issues: ["broken_contact_link"] }, now).action, "contact")
})

test("absence must be explicit and consistent", () => {
  const absent = { verdict: "confirmed_absent", checkedAt }
  assert.equal(findOpportunity(absent, now).action, "contact")
  assert.equal(findOpportunity({ ...absent, verdict: "unknown" }, now).eligible, false)
  assert.equal(findOpportunity({ ...absent, website: site.website }, now).reason, "conflict")
  assert.equal(findOpportunity({ ...absent, issues: site.issues }, now).reason, "conflict")
  assert.match(buildPreview(absent, preview, now), />Contact us</)
})

test("stale, future, malformed and impossible dates never qualify", () => {
  assert.equal(findOpportunity({ ...site, checkedAt: "2026-12-19T12:00:00Z" }, now).reason, "stale")
  assert.equal(findOpportunity({ ...site, checkedAt: "2026-12-19T12:00:00.001Z" }, now).eligible, true)
  for (const date of [null, "2026-11-31T12:00:00Z", "2026-12-26T12:00:01Z", "today"]) {
    assert.equal(findOpportunity({ ...site, checkedAt: date }, now).reason, "invalid")
  }
})

test("unknown, absent and contradictory issues never justify a repair", () => {
  for (const issues of [[], null, "broken_booking_link", ["unknown"], [...site.issues, "unreachable"]]) {
    assert.equal(findOpportunity({ ...site, issues }, now).eligible, false)
  }
  assert.equal(findOpportunity({ ...site, verdict: "good_site" }, now).reason, "conflict")
  assert.throws(() => buildPreview({ ...site, issues: [] }, preview, now))
})

test("reject directories, local addresses, credentialed and malformed URLs", () => {
  for (const website of [
    "https://www.tripadvisor.com/Restaurant_Review-example", "https://www.tripadvisor.co.uk/",
    "https://www.yelp.com./biz", "https://maps.google.co.uk/maps/place/example",
    "https://harbor.example/\u0000private", "https://harbor.example/\u0001private", "https://foo.internal", "https://127.0.0.1", "https://localhost",
    "https://x:password@harbor.example", "https:///harbor.example", "javascript:alert(1)", "https://a\\b.com"
  ]) {
    assert.equal(findOpportunity({ ...site, website }, now).reason, "unsupported_site")
    assert.throws(() => buildPreview(site, { ...preview, actionUrl: website }, now))
  }
})

test("preview escapes text and includes only the chosen destination", () => {
  const html = buildPreview({ ...site, privateNote: "private-marker" }, {
    businessName: '<script>"A&B"</script>', actionUrl: "https://harbor.example/a&b"
  }, now)
  assert.match(html, /&lt;script&gt;&quot;A&amp;B&quot;&lt;\/script&gt;/)
  assert.match(html, /href="https:\/\/harbor.example\/a&amp;b">Book an appointment</)
  assert.doesNotMatch(html, /private-marker|<script|<img|<form|<iframe/)
  for (const actionUrl of ["http://harbor.example", preview.actionUrl + "?", preview.actionUrl + "#",
    preview.actionUrl + "?token=demo", preview.actionUrl + "#private"]) {
    assert.throws(() => buildPreview(site, { ...preview, actionUrl }, now))
  }
})

test("only explicit receipt and acceptance advance an unpaid offer", () => {
  assert.equal(summarizeOutcome([]).stage, "draft")
  assert.equal(summarizeOutcome([received]).stage, "received")
  assert.deepEqual(summarizeOutcome([received, accepted]), { stage: "accepted", orders: 0, netCents: 0 })
  for (const events of [[accepted], [paid], [received, paid], [{ type: "sent" }], [null]]) {
    assert.throws(() => summarizeOutcome(events))
  }
})

test("replayed orders count once and a distinct order counts as repeat business", () => {
  const events = [received, accepted, paid, { ...paid }]
  assert.deepEqual(summarizeOutcome(events), { stage: "paid", orders: 1, netCents: 12000 })
  assert.deepEqual(summarizeOutcome([...events, { ...paid, orderId: "demo-02" }]), {
    stage: "repeat_paid", orders: 2, netCents: 24000
  })
  assert.throws(() => summarizeOutcome([...events, { ...paid, netCents: 1 }]))
})

test("invalid or overflowing amounts and blank order references fail closed", () => {
  for (const netCents of [0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => summarizeOutcome([received, accepted, { ...paid, netCents }]))
  }
  assert.throws(() => summarizeOutcome([received, accepted, { ...paid, orderId: " " }]))
  assert.throws(() => summarizeOutcome([received, accepted, paid, {
    orderId: "demo-02", type: "paid", netCents: Number.MAX_SAFE_INTEGER
  }]))
})
