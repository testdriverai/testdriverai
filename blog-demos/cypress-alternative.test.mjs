/**
 * Clicks a link that opens a new browser tab, checks the new tab's content,
 * then switches back to the first tab the way a user would.
 */
import { describe, expect, it } from "vitest";
import { TestDriver } from "../lib/vitest/hooks.mjs";

describe("New tab (Cypress alternative)", () => {
  it("follows a link into a new tab and comes back", async (context) => {
    const testdriver = TestDriver(context, { ip: context.ip || process.env.TD_IP });

    // Open the practice page in Chrome.
    await testdriver.provision.chrome({ url: "https://the-internet.herokuapp.com/windows" });

    // Click the link that opens a new tab.
    await testdriver.find("the Click Here link below the Opening a new window heading", { timeout: 30000 }).click();

    // Wait for the new tab, then check what it shows.
    await testdriver.find("the New Window heading", { timeout: 15000 });
    const newTab = await testdriver.assert(
      "the browser shows a second tab and the page says New Window",
    );
    expect(newTab).toBeTruthy();

    // Go back to the first tab.
    await testdriver.find("the first browser tab, titled The Internet, in the tab strip").click();

    // Check the original page is showing again.
    await testdriver.find("the Opening a new window heading", { timeout: 15000 });
    const firstTab = await testdriver.assert(
      "the page shows the Opening a new window heading with the Click Here link",
    );
    expect(firstTab).toBeTruthy();

    // Hold the final screen so the end of the replay shows the result.
    await testdriver.wait(3000);
  });
});
