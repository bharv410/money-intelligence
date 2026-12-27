const WEEK = 7 * 24 * 60 * 60 * 1000
const directory = /(?:^|\.)(?:facebook\.com|instagram\.com|linktr\.ee|yelp\.com|tiktok\.com|twitter\.com|x\.com|(?:google|tripadvisor)\.(?:com|[a-z]{2}|(?:co|com)\.[a-z]{2})|business\.site|nextdoor\.com)$/i
/** @type {import("./index.d.ts").Issue[]} */
const issuesByPriority = ["broken_booking_link", "broken_contact_link", "missing_contact_action"]

/** @param {unknown} value */
function parseWebsite(value) {
  if (typeof value !== "string" || !/^https?:\/\/[^/]/i.test(value) || /[\s\\\x00-\x1f\x7f]/.test(value)) return null
  let url
  try {
    url = new URL(value)
  } catch {
    return null
  }
  const host = url.hostname.replace(/\.$/, "")
  if (url.username || url.password || !/^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]*$/i.test(host)) return null
  if (/\.(?:localhost|local|internal)$/i.test(host) || directory.test(host)) return null
  return url
}

/** @param {unknown} value */
function checkTime(value) {
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value)) return NaN
  const time = Date.parse(value)
  if (!Number.isFinite(time)) return NaN
  const normalized = value.includes(".") ? value : value.replace("Z", ".000Z")
  return new Date(time).toISOString() === normalized ? time : NaN
}

/** @type {typeof import("./index.d.ts").findOpportunity} */
export function findOpportunity(observation, now = new Date()) {
  if (!observation || typeof observation !== "object" || !(now instanceof Date)) {
    return { eligible: false, reason: "invalid" }
  }
  const { checkedAt, verdict, website, issues = [] } = observation
  const age = now.getTime() - checkTime(checkedAt)
  if (!Number.isFinite(age) || age < 0 || !Array.isArray(issues)) return { eligible: false, reason: "invalid" }
  if (age >= WEEK) return { eligible: false, reason: "stale" }
  for (const issue of issues) {
    if (!issuesByPriority.includes(issue)) return { eligible: false, reason: "unverified" }
  }
  if (verdict === "no_site" || verdict === "confirmed_absent") {
    if (website != null || issues.length) return { eligible: false, reason: "conflict" }
    return { eligible: true, action: "contact", reason: "no_site" }
  }
  if (verdict !== "good_site" && verdict !== "bad_site") return { eligible: false, reason: "unverified" }
  if (!parseWebsite(website)) return { eligible: false, reason: "unsupported_site" }
  if (verdict === "good_site" && issues.length) return { eligible: false, reason: "conflict" }
  const reason = issuesByPriority.find(issue => issues.includes(issue))
  if (!reason) return { eligible: false, reason: "no_issue" }
  return { eligible: true, action: reason === "broken_booking_link" ? "book" : "contact", reason }
}

/** @param {string} text */
function escapeHtml(text) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;")
}

/** @type {typeof import("./index.d.ts").buildPreview} */
export function buildPreview(observation, preview, now = new Date()) {
  const decision = findOpportunity(observation, now)
  if (!decision.eligible) throw new Error("A verified opportunity is required")
  const name = preview?.businessName
  if (typeof name !== "string" || !name.trim() || name.length > 120 || /[\x00-\x1f\x7f]/.test(name)) {
    throw new TypeError("Invalid business name")
  }
  const destination = parseWebsite(preview.actionUrl)
  if (!destination || destination.protocol !== "https:" || /[?#]/.test(preview.actionUrl)) {
    throw new TypeError("Use a clean HTTPS action URL")
  }
  const label = decision.action === "book" ? "Book an appointment" : "Contact us"
  return [
    '<!doctype html>',
    '<html lang="en"><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="referrer" content="no-referrer">',
    '<title>Website preview</title>',
    '<main style="max-width:36rem;margin:12vh auto;padding:1.5rem;font:1.125rem system-ui;overflow-wrap:anywhere">',
    '<h1>' + escapeHtml(name.trim()) + '</h1>',
    '<a style="display:inline-block;background:#153d35;color:white;padding:1rem;border-radius:.5rem" href="' +
      escapeHtml(destination.href) + '">' + label + '</a>',
    '</main></html>'
  ].join("\n")
}

/** @type {typeof import("./index.d.ts").summarizeOutcome} */
export function summarizeOutcome(events) {
  if (!Array.isArray(events)) throw new TypeError("Expected an event list")
  const orders = new Map()
  /** @type {import("./index.d.ts").Outcome["stage"]} */
  let stage = "draft"
  let netCents = 0
  for (const event of events) {
    if (event?.type === "received" && stage === "draft") {
      stage = "received"
    } else if (event?.type === "accepted" && stage === "received") {
      stage = "accepted"
    } else if (event?.type === "paid" && orders.has(event.orderId)) {
      if (orders.get(event.orderId) !== event.netCents) throw new Error("Conflicting payment")
    } else if (event?.type === "paid" && ["accepted", "paid", "repeat_paid"].includes(stage)) {
      const { orderId, netCents: amount } = event
      if (typeof orderId !== "string" || !orderId.trim() || orderId !== orderId.trim() ||
          !Number.isSafeInteger(amount) || amount <= 0 || !Number.isSafeInteger(netCents + amount)) {
        throw new TypeError("Invalid payment")
      }
      orders.set(orderId, amount)
      netCents += amount
      stage = orders.size === 1 ? "paid" : "repeat_paid"
    } else {
      throw new Error("Invalid buyer event or sequence")
    }
  }
  return { stage, orders: orders.size, netCents }
}
