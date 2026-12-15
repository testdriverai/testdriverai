import { afterEach, describe, expect, it } from "vitest";
import { planNeedsUpgrade, upgradeRequiredMessage, upgradeUrl } from "./plan-gate.js";

afterEach(() => {
  delete process.env.TD_MCP_UPGRADE_URL;
});

describe("planNeedsUpgrade", () => {
  it("gates the free plan and a brand-new team with no plan set", () => {
    expect(planNeedsUpgrade("free")).toBe(true);
    expect(planNeedsUpgrade("")).toBe(true);
    expect(planNeedsUpgrade(null)).toBe(true);
  });

  it("lets every other plan through", () => {
    for (const plan of ["pro", "team", "enterprise", "oss", "github-team", "self-hosted"]) {
      expect(planNeedsUpgrade(plan)).toBe(false);
    }
  });

  it("does not gate when the backend reported no plan at all", () => {
    expect(planNeedsUpgrade(undefined)).toBe(false);
  });
});

describe("upgradeRequiredMessage", () => {
  it("carries the checkout link", () => {
    expect(upgradeRequiredMessage()).toContain(
      "https://console.testdriver.ai/checkout/pro?source=mcp_connector",
    );
  });

  it("honours the staging override", () => {
    process.env.TD_MCP_UPGRADE_URL = "https://console-dev.testdriver.ai/checkout/pro";
    expect(upgradeUrl()).toBe("https://console-dev.testdriver.ai/checkout/pro");
    expect(upgradeRequiredMessage()).toContain("console-dev.testdriver.ai");
  });
});
