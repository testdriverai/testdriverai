/**
 * plan-gate.ts
 *
 * The hosted connector's paywall. Anyone can sign in and connect, but a team on
 * the free plan can't start a sandbox: `session_start` returns an upgrade
 * message with a checkout link instead. This mirrors the console, where a free
 * team meets the same wall when it tries to reveal its API key.
 *
 * Only the hosted OAuth transport applies it. A local stdio server
 * authenticates with an API key, which a team can only get once it has
 * upgraded.
 */

import { brand } from "./brand.js";

/** Where a free team goes to start a trial. Overridable for staging. */
export function upgradeUrl(): string {
  return (
    process.env.TD_MCP_UPGRADE_URL ||
    `${brand.consoleUrl}/checkout/pro?source=mcp_connector`
  );
}

/**
 * Whether a team on `plan` must upgrade before starting a sandbox.
 *
 * `undefined` means the backend sent no plan at all (an older API, or a
 * transport that never exchanged a token), so there is nothing to gate on. An
 * empty or null plan is a brand-new signup, which is on free.
 */
export function planNeedsUpgrade(plan: string | null | undefined): boolean {
  if (plan === undefined) {
    return false;
  }
  return !plan || plan === "free";
}

/** The text the agent relays to the user in place of a sandbox. */
export function upgradeRequiredMessage(): string {
  // fullscreen.dev has no free plan and no trial: paying is the only way in.
  if (!brand.freeTrial) {
    return (
      `SUBSCRIPTION REQUIRED: ${brand.displayName} sandboxes need a paid plan. ` +
      `Subscribe to start your first sandbox: ${upgradeUrl()}\n\n` +
      "Show the user this link and stop. Don't retry session_start until they confirm they've subscribed."
    );
  }
  return (
    `UPGRADE REQUIRED: This ${brand.displayName} team is on the Free plan, which doesn't include sandbox sessions through the connector. ` +
    `Start a free trial of ${brand.displayName} Pro to continue: ${upgradeUrl()}\n\n` +
    "Show the user this link and stop. Don't retry session_start until they confirm they've upgraded."
  );
}
