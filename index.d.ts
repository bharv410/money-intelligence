export type Issue = "broken_booking_link" | "broken_contact_link" | "missing_contact_action"

export interface Observation {
  /** UTC ISO timestamp, with optional milliseconds. */
  checkedAt: string
  verdict: "no_site" | "confirmed_absent" | "good_site" | "bad_site" | "unknown"
  website?: string | null
  issues?: readonly Issue[]
}

export type Decision =
  | { eligible: true; action: "book" | "contact"; reason: Issue | "no_site" }
  | { eligible: false; reason: "invalid" | "stale" | "unverified" | "conflict" | "no_issue" | "unsupported_site" }

export function findOpportunity(observation: Observation, now?: Date): Decision

export interface Preview {
  businessName: string
  /** Confirmed HTTPS destination for the proposed action. */
  actionUrl: string
}

export function buildPreview(observation: Observation, preview: Preview, now?: Date): string

export type BuyerEvent =
  | { type: "received" | "accepted" }
  | { type: "paid"; orderId: string; netCents: number }

export interface Outcome {
  stage: "draft" | "received" | "accepted" | "paid" | "repeat_paid"
  orders: number
  netCents: number
}

/** Ordered, verified events for one buyer and sample, in one currency. */
export function summarizeOutcome(events: readonly BuyerEvent[]): Outcome
