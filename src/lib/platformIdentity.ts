// Trusted platform identity isolation (follow-up consideration 1 from
// the independent review retest, 15 Dec 2026).
//
// Test harnesses may override endpoints via URL parameters
// (?rpc=&peer=&hub=) to point a dashboard at a local LSP. Those
// overrides are routing conveniences only: they must never redefine
// WHO the trusted platform payee is. The trusted identity comes from
// build-time configuration (hosted demo) or the pinned public hub
// constant — never from the URL a visitor happened to open. Otherwise
// a crafted dashboard link (?hub=<attacker>) would make fee-invoice
// validation accept an invoice payable to the attacker.

export interface PlatformIdentitySources {
  /** Baked in at build time (Vercel env); undefined for local builds. */
  buildTimePubkey?: string
  /** Pinned public hub identity compiled into the bundle. */
  pinnedPubkey: string
  /** URL parameters of the current page (untrusted input). */
  urlParams?: URLSearchParams
}

/** Resolve the trusted platform pubkey. URL overrides are deliberately
 *  not consulted: ?hub= may steer routing in a test harness, but the
 *  fee payee check always uses the build-time/pinned identity. */
export function trustedPlatformPubkey(sources: PlatformIdentitySources): string {
  return sources.buildTimePubkey ?? sources.pinnedPubkey
}

/** True when a pubkey is the trusted platform identity (case-insensitive
 *  hex comparison), regardless of any URL endpoint override in play. */
export function isTrustedPlatformPubkey(
  pubkey: string | null | undefined,
  sources: PlatformIdentitySources,
): boolean {
  if (!pubkey) return false
  return pubkey.toLowerCase() === trustedPlatformPubkey(sources).toLowerCase()
}
